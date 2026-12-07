// Story S-B (#94): what the Feedback button builds and sends. The phone's own screenshot is the picture (no screenshot library).
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { buildPayload, DOING, fitSize, flushQueue, IMAGE_MAX_BYTES, IMAGE_MAX_PX, queueReport, shrinkToLimit, type Report } from "../../src/lib/feedback";
import { PlaceError, sendFeedback } from "../../src/lib/orders";

const base = {
  text: "Accept button did nothing", doing: "cooking" as const, role: "kitchen", screen: "/kitchen/", session: "s1",
  order: { id: "o1", status: "placed" }, build: "abc1234", phone: "Pixel 7", online: true, now: new Date("2026-10-15T15:00:00Z"),
  trail: [{ at: "2026-10-15T14:59:58Z", line: "tap Accept" }],
};
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage;
};

describe("buildPayload", () => {
  it("S1 carries the words, the screen, the order and the trail, and no secret", () => {
    const p = buildPayload({ ...base, image: "QUJD" });
    expect(p).toMatchObject({ action: "feedback", session_id: "s1", role: "kitchen", screen: "/kitchen/", order_id: "o1", doing: "cooking", text: "Accept button did nothing", image_b64: "QUJD" });
    expect(p.context).toEqual({ order_status: "placed", build: "abc1234", phone: "Pixel 7", online: true, at: "2026-10-15T15:00:00.000Z", trail: base.trail });
    expect(JSON.stringify(p)).not.toMatch(/token|apikey|password/i);
  });
  it("S2 leaves the picture out when there is none", () => {
    expect("image_b64" in buildPayload(base)).toBe(false);
  });
  it("refuses an empty report and cuts the text at 300 characters", () => {
    expect(() => buildPayload({ ...base, text: "   " })).toThrow(/what happened/i);
    expect(buildPayload({ ...base, text: "a".repeat(400) }).text).toHaveLength(300);
  });
  it("knows the six things a tester can be doing", () => {
    expect(DOING).toEqual(["ordering", "cooking", "delivering", "watching ops", "installing", "other"]);
  });
});

describe("picture size (S4)", () => {
  it("fits the long side to 1280 px and never enlarges", () => {
    expect(IMAGE_MAX_PX).toBe(1280);
    expect(fitSize(4000, 2000)).toEqual({ width: 1280, height: 640 });
    expect(fitSize(1000, 3000)).toEqual({ width: 427, height: 1280 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
  it("lowers the quality until the picture is at most 1.5 MB", async () => {
    expect(IMAGE_MAX_BYTES).toBe(1.5 * 1024 * 1024);
    const sizes: Record<string, number> = { "0.8": 4_000_000, "0.65": 2_000_000, "0.5": 1_400_000 };
    const tried: number[] = [];
    const out = await shrinkToLimit(async (q) => { tried.push(q); return new Blob([new Uint8Array(sizes[String(q)] ?? 100)]); });
    expect(tried).toEqual([0.8, 0.65, 0.5]);
    expect(out.size).toBe(1_400_000);
  });
  it("gives up with a clear message when even the lowest quality is too big", async () => {
    await expect(shrinkToLimit(async () => new Blob([new Uint8Array(5_000_000)]))).rejects.toThrow(/too big/i);
  });
});

describe("a queued note survives a server fault (story 1751, reviewer 21 Nov)", () => {
  const R = { action: "feedback", session_id: "s1", role: "kitchen", screen: "/", order_id: "", doing: "other", text: "keep me", context: {} } as Report;
  let answer: { data?: unknown; error?: { message: string } | null; status?: number } = {};
  const client = { rpc: async () => answer } as unknown as SupabaseClient;
  it("a 500, then not_signed_in keep the note; a 200 empties the queue; a named refusal drops it", async () => {
    const store = memory();
    queueReport(store, R);
    answer = { data: null, error: { message: "Internal Server Error" }, status: 500 };
    expect(await flushQueue(store, (r) => sendFeedback(r, client))).toBe(1);
    answer = { data: { ok: false, error: "not_signed_in", message: "Sign in again." }, error: null };
    expect(await flushQueue(store, (r) => sendFeedback(r, client))).toBe(1);
    answer = { data: { ok: true, id: "f1" }, error: null };
    expect(await flushQueue(store, (r) => sendFeedback(r, client))).toBe(0);
    queueReport(store, R);
    answer = { data: { ok: false, error: "text_too_long", message: "Too long." }, error: null };
    expect(await flushQueue(store, (r) => sendFeedback(r, client))).toBe(0);
  });
  it("a 4xx the server can never take is a refusal: a fresh send shows the error; a flush drops it and goes on", async () => {
    const store = memory();
    queueReport(store, { ...R, text: "bad" });
    queueReport(store, { ...R, text: "good" });
    const sent: string[] = [];
    const c = { rpc: async (_n: string, a: Record<string, unknown>) => (a.p_text === "bad" ? { data: null, error: { message: "Bad Request" }, status: 400 } : (sent.push(String(a.p_text)), { data: { ok: true, id: "f3" }, error: null })) } as unknown as SupabaseClient;
    expect(await flushQueue(store, (r) => sendFeedback(r, c))).toBe(0);
    expect(sent).toEqual(["good"]);
    await expect(sendFeedback(R, { rpc: async () => ({ data: null, error: { message: "Not Found" }, status: 404 }) } as unknown as SupabaseClient)).rejects.toMatchObject({ message: "Could not send the note. Try again." });
    for (const status of [0, 401, 408, 429, 500, 503]) await expect(sendFeedback(R, { rpc: async () => ({ data: null, error: { message: "x" }, status }) } as unknown as SupabaseClient)).rejects.toMatchObject({ code: "network" });
  });
  it("the admin app sends as ops: the function has no admin role", async () => {
    let seen: Record<string, unknown> = {};
    const c = { rpc: async (_n: string, a: Record<string, unknown>) => { seen = a; return { data: { ok: true, id: "f2" }, error: null }; } } as unknown as SupabaseClient;
    await sendFeedback({ ...R, role: "admin" }, c);
    expect(seen.p_role).toBe("ops");
  });
});

describe("offline queue (S3)", () => {
  const report = (n: number): Report => ({ action: "feedback", session_id: "s1", role: "kitchen", screen: "/", order_id: "", doing: "other", text: "r" + n, context: {} });
  it("keeps reports in order and sends them when online, stopping at the first failure", async () => {
    const store = memory();
    queueReport(store, report(1));
    queueReport(store, report(2));
    queueReport(store, report(3));
    const sent: string[] = [];
    const left = await flushQueue(store, async (r) => { if (r.text === "r2") throw new PlaceError("No network.", "network"); sent.push(r.text); });
    expect(sent).toEqual(["r1"]);
    expect(left).toBe(2);
    expect(await flushQueue(store, async (r) => void sent.push(r.text))).toBe(0);
    expect(sent).toEqual(["r1", "r2", "r3"]);
  });
  it("drops the picture, not the words, when the phone has no room", () => {
    const store = { ...memory(), setItem: (_k: string, v: string) => { if (v.includes("BIG")) throw new Error("quota"); } } as unknown as Storage;
    expect(queueReport(store, { ...report(1), image_b64: "BIG" })).toBe(true);
  });
});

describe("sendFeedback (story 1751: the database function, not the webhook)", () => {
  const R = { action: "feedback", session_id: "s1", role: "kitchen", screen: "/", order_id: "", doing: "other", text: "hi", context: { a: 1 } } as Report;
  const client = (answer: () => Promise<{ data?: unknown; error?: { message: string } | null; status?: number }>, seen: { name?: string; args?: Record<string, unknown> } = {}) =>
    ({ rpc: async (name: string, args: Record<string, unknown>) => { seen.name = name; seen.args = args; return answer(); } }) as unknown as SupabaseClient;
  it("calls feedback_save_v3 (story 2004) with the words and the note's id, not the session, and returns the new id", async () => {
    const seen: { name?: string; args?: Record<string, unknown> } = {};
    expect(await sendFeedback(R, client(async () => ({ data: { ok: true, id: "f1" }, error: null }), seen))).toBe("f1");
    expect(seen.name).toBe("feedback_save_v3");
    expect(seen.args).toEqual({ p_role: "kitchen", p_screen: "/", p_order: null, p_doing: "other", p_text: "hi", p_context: { a: 1 }, p_note: null });
    await sendFeedback({ ...R, note_id: "n-1" }, client(async () => ({ data: { ok: true, id: "f1" }, error: null }), seen));
    expect(seen.args?.p_note).toBe("n-1");
  });
  it("story 2004: a phone with no crypto.randomUUID (WebView before 92) still gets a valid id", () => {
    const keep = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      expect(buildPayload({ ...base }).note_id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: keep, configurable: true });
    }
  });
  it("story 2004: every built note has its own id; a customer note keeps 500 letters, a staff note 300", () => {
    const a = buildPayload({ ...base, role: "customer", text: "x".repeat(600) }), b = buildPayload({ ...base, text: "x".repeat(600) });
    expect(a.note_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(a.note_id).not.toBe(b.note_id);
    expect([a.text.length, b.text.length]).toEqual([500, 300]);
  });
  it("a named refusal shows the server's true words; a dead network is code network", async () => {
    await expect(sendFeedback(R, client(async () => ({ data: { ok: false, error: "too_many", message: "You have sent a lot of notes. Try again in an hour." }, error: null })))).rejects.toMatchObject({ code: "too_many", message: "You have sent a lot of notes. Try again in an hour." });
    await expect(sendFeedback(R, client(async () => ({ data: null, error: { message: "TypeError: Failed to fetch" }, status: 0 })))).rejects.toMatchObject({ code: "network" });
    await expect(sendFeedback(R, client(async () => { throw new TypeError("x"); }))).rejects.toMatchObject({ code: "network" });
  });
});
