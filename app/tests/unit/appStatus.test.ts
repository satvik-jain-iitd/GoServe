// 24 Dec 2026 (system design review): an open app asks the server once at the start, when it comes back to the front, and every five minutes while it is looked at.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readStatus, watchStatus } from "../../src/lib/appStatus";

const OK = { ok: true, level: 1, login: { otp: true, email: false, google: false }, pay_online: false, paused: false, too_old: false };
const client = (answer: () => unknown) => { const rpc = vi.fn(async () => { const a = answer(); if (a instanceof Error) throw a; return a; }); return { rpc, c: { rpc } as never }; };
const page = () => { const on: Record<string, () => void> = {}; return { visibilityState: "visible" as DocumentVisibilityState, addEventListener: (n: string, f: () => void) => { on[n] = f; }, removeEventListener: (n: string) => { delete on[n]; }, on }; };
let win: Record<string, () => void> = {};
beforeEach(() => { vi.useFakeTimers(); win = {}; vi.stubGlobal("navigator", { userAgent: "Android" }); vi.stubGlobal("window", { addEventListener: (n: string, f: () => void) => { win[n] = f; }, removeEventListener: (n: string) => { delete win[n]; } }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("readStatus", () => {
  it("is the server's answer, or null when there is none or it makes no sense", async () => {
    const good = client(() => ({ data: OK, error: null }));
    expect(await readStatus(good.c, "customer")).toEqual(OK);
    expect(good.rpc).toHaveBeenCalledWith("app_status_v1", { p: { app: "customer", platform: "android" } });
    for (const bad of [{ data: null, error: null }, { data: null, error: { message: "x" } }, { data: { ok: true }, error: null }, { data: { ...OK, ok: false }, error: null }, new Error("offline")]) expect(await readStatus(client(() => bad).c, "customer")).toBeNull();
  });
});

describe("watchStatus", () => {
  it("in an hour of looking it asks 13 times, where it once asked 1,350 times", async () => {
    const { rpc, c } = client(() => ({ data: OK, error: null }));
    const stop = watchStatus(c, "customer", () => {}, page() as never);
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(rpc).toHaveBeenCalledTimes(13);
    stop(); await vi.advanceTimersByTimeAsync(3_600_000);
    expect(rpc).toHaveBeenCalledTimes(13);
  });
  it("in a pocket it asks nothing, and at once when it comes out again", async () => {
    const { rpc, c } = client(() => ({ data: OK, error: null })), doc = page();
    watchStatus(c, "customer", () => {}, doc as never);
    await vi.advanceTimersByTimeAsync(1_000);
    doc.visibilityState = "hidden"; await vi.advanceTimersByTimeAsync(3_600_000);
    expect(rpc).toHaveBeenCalledTimes(1);
    doc.visibilityState = "visible"; doc.on.visibilitychange(); await vi.advanceTimersByTimeAsync(0);
    expect(rpc).toHaveBeenCalledTimes(2);
    doc.on.visibilitychange(); await vi.advanceTimersByTimeAsync(0);
    expect(rpc).toHaveBeenCalledTimes(2);   // twice in a minute is once
  });
  it("no answer: it says so, asks again after 3, 8 and 20 seconds, and at once when the net is back", async () => {
    let up = false; const said: unknown[] = [];
    const { rpc, c } = client(() => (up ? { data: OK, error: null } : new Error("offline")));
    watchStatus(c, "customer", (s) => said.push(s), page() as never);
    for (const [ms, n] of [[0, 1], [3_000, 2], [8_000, 3], [20_000, 4], [20_000, 5]]) { await vi.advanceTimersByTimeAsync(ms); expect(rpc).toHaveBeenCalledTimes(n); }
    up = true; win.online(); await vi.advanceTimersByTimeAsync(0);
    expect(said).toEqual([null, null, null, null, null, OK]);
  });
});
