// 24 Dec 2026: this phone and its alerts, one way for all four apps (lib/phone.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.fn();
let login: ((e: string, s: unknown) => void) | null = null;
vi.mock("../../src/lib/supabase", () => ({ getClient: () => ({ rpc, auth: { onAuthStateChange: (cb: typeof login) => { login = cb; return { data: { subscription: { unsubscribe: () => { login = null; } } } }; } } }) }));
import { appWorker, forgetPhone, keepAlerts, leaveOldWorker, savePhone, takeLink, webAlerts } from "../../src/lib/phone";

const reg = (path: string, o: { endpoint?: string; key?: number[]; state?: string } = {}) => {
  let sub: { endpoint: string; options: object; unsubscribe: () => Promise<boolean>; toJSON: () => object } | null = null;
  const make = (key: ArrayBuffer) => ({ endpoint: `https://p.test${path}${key.byteLength}`, options: { applicationServerKey: key }, unsubscribe: vi.fn(async () => { sub = null; return true; }), toJSON: () => ({ endpoint: `https://p.test${path}`, keys: { p256dh: "P", auth: "A" } }) });
  if (o.endpoint) sub = { ...make(new Uint8Array(o.key ?? [1, 2, 3]).buffer), endpoint: o.endpoint };
  return { scope: `https://app.test${path}`, active: { state: o.state ?? "activated", addEventListener: vi.fn() }, unregister: vi.fn(async () => true),
    pushManager: { getSubscription: async () => sub, subscribe: vi.fn(async (x: { applicationServerKey: Uint8Array }) => (sub ??= make(x.applicationServerKey.slice().buffer))) } };
};
let regs: ReturnType<typeof reg>[] = [], listeners: Record<string, () => void> = {};
const world = (ready: ReturnType<typeof reg>, all = [ready]) => {
  regs = all; listeners = {};
  vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve(ready), register: vi.fn(async (_u: string, o: { scope: string }) => { const r = regs.find((x) => new URL(x.scope).pathname === o.scope) ?? reg(o.scope); if (!regs.includes(r)) regs.push(r); return r; }), getRegistrations: async () => regs } });
  vi.stubGlobal("window", { PushManager: class {}, addEventListener: (n: string, f: () => void) => { listeners[n] = f; }, removeEventListener: (n: string) => { delete listeners[n]; } });
  vi.stubGlobal("Notification", { permission: "granted", requestPermission: async () => "granted" });
  vi.stubGlobal("location", { origin: "https://app.test" });
};
beforeEach(() => { rpc.mockReset(); rpc.mockResolvedValue({ data: { ok: true, id: 5, left: 0 }, error: null }); vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "AQID"); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });

describe("each app has its own worker", () => {
  it("takes the one at its own address, and makes it when the old one at / still answers", async () => {
    const own = reg("/kitchen/"); world(own);
    expect(await appWorker("kitchen")).toBe(own);
    const old = reg("/"); world(old);
    expect(new URL((await appWorker("rider")).scope).pathname).toBe("/rider/");
  });
  it("two apps in one browser are two lines on the server, each under its own app", async () => {
    world(reg("/kitchen/"));
    expect(await webAlerts("kitchen", false)).toBe("on");
    expect(rpc).toHaveBeenCalledWith("device_save_v1", { p: expect.objectContaining({ app: "kitchen", kind: "web", address: "https://p.test/kitchen/", p256dh: "P", auth: "A", version: expect.any(String) }) });
  });
  it("the old worker goes when nobody hears through it any more, and stays while another app does", async () => {
    const old = reg("/", { endpoint: "https://p.test/old" }), own = reg("/customer/"); world(own, [old, own]);
    rpc.mockResolvedValueOnce({ data: { ok: true, left: 1 }, error: null });
    await leaveOldWorker("customer");
    expect(rpc).toHaveBeenCalledWith("device_forget_v1", { p_address: "https://p.test/old", p_app: "customer" });
    expect(old.unregister).not.toHaveBeenCalled();
    await leaveOldWorker("kitchen");
    expect(old.unregister).toHaveBeenCalledTimes(1);
  });
  it("no answer from the server: the old one stays, nobody goes deaf", async () => {
    const old = reg("/", { endpoint: "https://p.test/old" }); world(old);
    rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    await leaveOldWorker("customer");
    expect(old.unregister).not.toHaveBeenCalled();
  });
});

describe("on is only said once the server has this phone", () => {
  it("refused, unreachable or without an answer is not on", async () => {
    world(reg("/kitchen/"));
    for (const a of [{ data: null, error: { message: "x" } }, { data: { ok: false, error: "not_allowed" }, error: null }, { data: null, error: null }]) { rpc.mockResolvedValueOnce(a); expect(await webAlerts("kitchen", false)).toBe("failed"); }
  });
  it("our public key was changed: the deaf line goes and a new one is made", async () => {
    const own = reg("/kitchen/", { endpoint: "https://p.test/deaf", key: [9, 9, 9] }); world(own);
    expect(await webAlerts("kitchen", false)).toBe("on");
    expect(own.pushManager.subscribe).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][1].p.address).toBe("https://p.test/kitchen/");
  });
  it("an installed app gets its number and key once", async () => {
    rpc.mockResolvedValue({ data: { ok: true, id: 5, key: "k" }, error: null });
    const kept = vi.fn();
    expect(await savePhone("rider", { kind: "android", address: "tok" }, kept)).toBeNull();
    expect(rpc).toHaveBeenCalledWith("device_save_v1", { p: { app: "rider", kind: "android", address: "tok" } });
    expect(kept).toHaveBeenCalledWith(5, "k");
  });
  it("forget says how many of our apps still use it, or null without an answer", async () => {
    rpc.mockResolvedValueOnce({ data: { ok: true, left: 2 }, error: null }).mockResolvedValueOnce({ data: null, error: { message: "x" } });
    expect([await forgetPhone("customer", "a"), await forgetPhone("customer", "a")]).toEqual([2, null]);
  });
});

describe("keepAlerts", () => {
  it("saves at the sign in, again after 5, 30 and 120 seconds while it fails, when the net is back, and for another person", async () => {
    vi.useFakeTimers(); world(reg("/kitchen/"));
    let ok = false; const said: string[] = [], save = vi.fn(async () => (ok ? "on" as const : "failed" as const));
    const stop = keepAlerts("kitchen", () => true, (r) => said.push(r), save);
    login!("SIGNED_IN", { user: { id: "u1" } }); await vi.advanceTimersByTimeAsync(0);
    for (const [ms, n] of [[5_000, 2], [30_000, 3], [120_000, 4], [600_000, 4]]) { await vi.advanceTimersByTimeAsync(ms); expect(save, `${ms}`).toHaveBeenCalledTimes(n); }
    ok = true; listeners.online(); await vi.advanceTimersByTimeAsync(0);
    expect(said).toEqual(["failed", "failed", "failed", "failed", "on"]);
    login!("TOKEN_REFRESHED", { user: { id: "u1" } }); expect(save).toHaveBeenCalledTimes(5);   // the same person: nothing to save again
    login!("SIGNED_IN", { user: { id: "u2" } }); expect(save).toHaveBeenCalledTimes(6);
    stop(); expect([login, listeners.online]).toEqual([null, undefined]);
  });
  it("alerts off, or not allowed: nothing is saved", async () => {
    vi.useFakeTimers(); world(reg("/kitchen/"));
    const save = vi.fn(async () => "on" as const);
    keepAlerts("kitchen", () => false, () => undefined, save);
    login!("SIGNED_IN", { user: { id: "u1" } }); await vi.advanceTimersByTimeAsync(300_000);
    expect(save).not.toHaveBeenCalled();
  });
});

describe("the link of an alert", () => {
  const O = "7e57ab1e-0000-4000-8000-0000000000f1";
  const at = (search: string) => { const w = { location: { search, pathname: "/customer/" }, history: { state: null, replaceState: vi.fn() } }; return { w, link: takeLink(w as never) }; };
  it("is read once and leaves the rest of the address alone", () => {
    const { w, link } = at(`?order_id=${O}&x=1`);
    expect(link).toEqual({ order: O, rate: undefined, dish: undefined });
    expect(w.history.replaceState).toHaveBeenCalledWith(null, "", "/customer/?x=1");
  });
  it("anything that is not one of our ids is nothing", () => {
    for (const s of ["", "?order_id=1", "?order_id=<script>", "?other=1"]) { const { w, link } = at(s); expect([link.order, link.rate, link.dish], s).toEqual([undefined, undefined, undefined]); expect(w.history.replaceState).not.toHaveBeenCalled(); }
    expect(at(`?rate_order=${O}`).link.rate).toBe(O);
    expect(at(`?dish_id=${O}`).link.dish).toBe(O);
  });
  it("an admin's alert names a page of the app, and only one of the two", () => {
    for (const see of ["numbers", "working"]) { const { w, link } = at(`?see=${see}`); expect(link.see).toBe(see); expect(w.history.replaceState).toHaveBeenCalled(); }
    expect(at("?see=people").link.see).toBeUndefined();
  });
});
