// Story 1864 layer (b1): the nightly run makes its own kitchen on the DEV project through PostgREST and removes it again. Fake fetch only.
import { describe, expect, it, vi } from "vitest";
import { DEV_REF } from "../live/nightlyDev";
import { CHILDREN, NIGHTLY_KITCHEN_ID, NIGHTLY_LAT, NIGHTLY_PIN, cleanupNightlyKitchen, seedNightlyKitchen } from "../live/nightlyKitchen";

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const key = (ref: string) => `${b64({ alg: "HS256" })}.${b64({ ref, role: "service_role" })}.sig`;
const dev = (f: typeof fetch) => ({ url: `https://${DEV_REF}.supabase.co`, key: key(DEV_REF), fetch: f });
const rec = () => { const calls: { m: string; p: string; b?: any }[] = []; const f = vi.fn(async (u: string, i: any) => { calls.push({ m: i.method, p: u.replace(/^https:\/\/[^/]+/, ""), b: i.body ? JSON.parse(i.body) : undefined }); return new Response("[]", { status: 200 }); }); return { calls, f: f as unknown as typeof fetch }; };
const ids = { kitchen: "k-user", rider: "r-user", admin: "a-user" };

describe("nightly kitchen", () => {
  it("refuses prod before any call", async () => {
    const f = vi.fn();
    await expect(seedNightlyKitchen({ url: "https://vpuumnslnionplrxmqlf.supabase.co", key: key("vpuumnslnionplrxmqlf"), fetch: f as unknown as typeof fetch }, ids)).rejects.toThrow(/dev/i);
    await expect(cleanupNightlyKitchen({ url: "https://vpuumnslnionplrxmqlf.supabase.co", key: key("vpuumnslnionplrxmqlf"), fetch: f as unknown as typeof fetch })).rejects.toThrow(/dev/i);
    expect(f).not.toHaveBeenCalled();
  });
  it("seeds one kitchen in its own pin, one dish, and the three role rows", async () => {
    const { calls, f } = rec();
    await seedNightlyKitchen(dev(f), ids);
    const posts = calls.filter((c) => c.m === "POST" && !c.p.includes("/rpc/"));
    expect(posts.map((c) => c.p.split("?")[0])).toEqual(["/rest/v1/kitchens", "/rest/v1/menu_items", "/rest/v1/kitchen_staff", "/rest/v1/riders", "/rest/v1/admins"]);
    expect(posts[0].b).toMatchObject({ id: NIGHTLY_KITCHEN_ID, pin_codes: [NIGHTLY_PIN] });
    expect(posts[2].b).toMatchObject({ kitchen_id: NIGHTLY_KITCHEN_ID, user_id: ids.kitchen });
  });
  it("removes leftovers first, so a crashed earlier run does not break this one", async () => {
    const { calls, f } = rec();
    await seedNightlyKitchen(dev(f), ids);
    expect(calls[0].p).toBe("/rest/v1/rpc/nightly_clear_v1");   // frozen events can only go through this function
    expect(calls[0].b).toEqual({ p_kitchen: NIGHTLY_KITCHEN_ID });
    expect(calls[1].m).toBe("DELETE");
  });
  it("cleanup deletes only rows tied to the nightly kitchen and the nightly users", async () => {
    const { calls, f } = rec();
    await cleanupNightlyKitchen(dev(f), ids);
    const paths = calls.slice(1).map((c) => c.m + " " + c.p);
    expect(paths.every((p) => p.startsWith("DELETE ") && /eq\./.test(p))).toBe(true);
    expect(paths.some((p) => p.includes("/rest/v1/kitchens?id=eq." + NIGHTLY_KITCHEN_ID))).toBe(true);
  });
});

import { waitForOrderStatus } from "../live/nightlyKitchen";
describe("waitForOrderStatus", () => {
  const status = (s: string) => new Response(JSON.stringify([{ status: s }]), { status: 200 });
  it("returns as soon as the order has the status", async () => {
    const seq = ["placed", "placed", "accepted"]; let i = 0;
    const f = vi.fn(async () => status(seq[i++])) as unknown as typeof fetch;
    await waitForOrderStatus(dev(f), "o1", "accepted", { timeoutMs: 1000, everyMs: 1 });
    expect(i).toBe(3);
  });
  it("throws with the last status when the time limit passes (never waits forever)", async () => {
    const f = vi.fn(async () => status("placed")) as unknown as typeof fetch;
    await expect(waitForOrderStatus(dev(f), "o1", "ready", { timeoutMs: 30, everyMs: 5 })).rejects.toThrow(/placed/);
  });
});

describe("after a full journey", () => {
  it("cleanup deletes every child that points at orders or the kitchen before the order and the kitchen", async () => {
    const { calls, f } = rec();
    await cleanupNightlyKitchen(dev(f), ids);
    const order = calls.map((c) => c.p.split("?")[0].replace("/rest/v1/", ""));
    for (const t of ["decision_log", "run_log", "params", "feedback"]) expect(order.indexOf(t), t).toBeGreaterThanOrEqual(0);
    expect(order.indexOf("rpc/nightly_clear_v1")).toBe(0);   // order_events are frozen except inside nightly_clear_v1
    expect(order.indexOf("decision_log")).toBeLessThan(order.indexOf("orders"));
    expect(order).not.toContain("order_events");
    expect(order.indexOf("orders")).toBeLessThan(order.indexOf("kitchens"));
    expect(CHILDREN.length + 4).toBe(order.length);   // nightly_clear_v1, children, rider, admin, kitchen
  });
  it("the nightly point is far from Delhi, Indore, Patna, Hyderabad and Mumbai", () => {
    expect(NIGHTLY_LAT).toBeLessThan(15);
  });
});

import { nightlyLeftovers } from "../live/nightlyKitchen";
describe("nightlyLeftovers", () => {
  it("counts the rows of the nightly kitchen in kitchens, orders and order_events", async () => {
    const f = vi.fn(async (u: string) => new Response(JSON.stringify(u.includes("/orders?") ? [{}, {}] : u.includes("/kitchens?") ? [{}] : []), { status: 200 })) as unknown as typeof fetch;
    expect(await nightlyLeftovers(dev(f))).toEqual({ kitchens: 1, orders: 2, events: 0 });
  });
});

import { actOnOrder } from "../live/nightlyKitchen";
describe("actOnOrder", () => {
  it("sends the action with the caller's own session and returns the status and the error", async () => {
    const seen: any[] = [];
    const f = vi.fn(async (u: string, i: any) => { seen.push({ u, h: i.headers, b: JSON.parse(i.body) }); return new Response(JSON.stringify({ ok: false, error: "cannot_cancel" }), { status: 409 }); }) as unknown as typeof fetch;
    const r = await actOnOrder(dev(f), "kitchen-jwt", "o1", "cancel", "changed my mind");
    expect(r).toEqual({ status: 409, ok: false, error: "cannot_cancel" });
    expect(seen[0].u).toMatch(/\/functions\/v1\/order-actions$/);
    expect(seen[0].h.authorization).toBe("Bearer kitchen-jwt");
    expect(seen[0].b).toEqual({ order_id: "o1", action: "cancel", reason: "changed my mind" });
  });
  it("refuses prod before any call", async () => {
    const f = vi.fn();
    await expect(actOnOrder({ url: "https://vpuumnslnionplrxmqlf.supabase.co", key: key("vpuumnslnionplrxmqlf"), fetch: f as unknown as typeof fetch }, "j", "o", "accept")).rejects.toThrow(/dev/i);
    expect(f).not.toHaveBeenCalled();
  });
});

describe("two riders (race 2)", () => {
  it("seeds a second rider row and cleanup removes both riders", async () => {
    const a = rec();
    await seedNightlyKitchen(dev(a.f), { ...ids, rider2: "r2-user" });
    const riders = a.calls.filter((c) => c.m === "POST" && c.p.startsWith("/rest/v1/riders"));
    expect(riders.map((c) => c.b.user_id)).toEqual(["r-user", "r2-user"]);
    const b = rec();
    await cleanupNightlyKitchen(dev(b.f), { ...ids, rider2: "r2-user" });
    const gone = b.calls.filter((c) => c.m === "DELETE" && c.p.startsWith("/rest/v1/riders")).map((c) => c.p);
    expect(gone).toEqual(["/rest/v1/riders?user_id=eq.r-user", "/rest/v1/riders?user_id=eq.r2-user"]);
  });
});
