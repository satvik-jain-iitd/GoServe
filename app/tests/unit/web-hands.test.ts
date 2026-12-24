// What the web page does with the browser's own functions, and what it does when they are missing, blocked or slow.
import { describe, expect, it, vi } from "vitest";
import { abortIn, endingFetch } from "../../src/lib/abortIn";
import { keepCodeStep, loadCodeStep } from "../../src/lib/codeStep";
import { newId } from "../../src/lib/newId";
import { guardStorage, memoryStore } from "../../src/lib/safeStorage";
import { atRest, watchForUpdates } from "../../src/lib/updates";

describe("a request that hangs has an end", () => {
  const hang = () => vi.fn((_: unknown, init?: RequestInit) => new Promise<Response>((_ok, no) => init?.signal?.addEventListener("abort", () => no(new Error("aborted")))));
  it("a read and a login after 10 seconds, a write after 20, a file never", async () => {
    vi.useFakeTimers();
    try {
      for (const [url, method, ms] of [["https://x/rest/v1/orders", "GET", 10_000], ["https://x/auth/v1/signup", "POST", 10_000], ["https://x/rest/v1/rpc/cancel_order", "POST", 20_000]] as const) {
        const f = hang(), done = vi.fn(); endingFetch(f as never)(url, { method }).catch(done);
        await vi.advanceTimersByTimeAsync(ms - 1); expect(done, url).not.toHaveBeenCalled(); await vi.advanceTimersByTimeAsync(2); expect(done, url).toHaveBeenCalledOnce();
      }
      const f = hang(); void endingFetch(f as never)("https://x/storage/v1/object/a", { method: "POST" }); expect(f.mock.calls[0][1]?.signal).toBeUndefined();
      const s = abortIn(5); await vi.advanceTimersByTimeAsync(6); expect(s.aborted).toBe(true);
    } finally { vi.useRealTimers(); }
  });
  it("the caller's own stop still stops it", async () => { const me = new AbortController(), f = hang(), p = endingFetch(f as never)("https://x/rest/v1/a", { signal: me.signal }); me.abort(); await expect(p).rejects.toThrow("aborted"); });
});
describe("the code step outlives the page for ten minutes", () => {
  it("comes back with its number and its clock, and not after that, nor a damaged one", () => {
    const s = memoryStore(), T = 1_000_000; keepCodeStep({ phone: "9876543210", until: T + 30_000, at: T, noSms: false }, s);
    expect(loadCodeStep(T + 60_000, s)).toEqual({ phone: "9876543210", until: T + 30_000, at: T, noSms: false }); expect(loadCodeStep(T + 601_000, s)).toBeNull(); expect(loadCodeStep(T - 1, s)).toBeNull();
    keepCodeStep(null, s); expect(loadCodeStep(T, s)).toBeNull(); s.setItem("gs-code-step", "{"); expect(loadCodeStep(T, s)).toBeNull();
  });
});
describe("a browser that blocks storage", () => {
  it("gets a store in memory instead of a blank page; a working one is left alone", () => {
    const w = {} as Window; Object.defineProperty(w, "localStorage", { configurable: true, get() { throw new Error("SecurityError"); } }); const own = memoryStore(); Object.defineProperty(w, "sessionStorage", { configurable: true, value: own });
    guardStorage(w); w.localStorage.setItem("a", "1"); expect(w.localStorage.getItem("a")).toBe("1"); expect(w.sessionStorage).toBe(own);
  });
});
it("an old WebView without randomUUID still gets a right id", () => { const real = crypto.randomUUID; try { (crypto as { randomUUID?: unknown }).randomUUID = undefined; expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/); } finally { crypto.randomUUID = real; } });
describe("a new build never interrupts", () => {
  const make = (rest: () => boolean, state: "visible" | "hidden" = "visible") => {
    const l: Record<string, (() => void)[]> = {}, on = (e: string, f: () => void) => { (l[e] ??= []).push(f); }; let minute = () => undefined as void; const doc = { visibilityState: state, addEventListener: on };
    const reload = vi.fn(); watchForUpdates({ controller: {}, addEventListener: on, getRegistration: async () => undefined } as never, doc as never, reload, rest, (f) => { minute = f; });
    return { fire: (e: string) => l[e]?.forEach((f) => f()), hide: () => { doc.visibilityState = "hidden"; l.visibilitychange?.forEach((f) => f()); }, minute: () => minute(), reload };
  };
  it("waits while the page is looked at, and loads again when it goes out of sight", () => { const a = make(() => true); a.fire("controllerchange"); expect(a.reload).not.toHaveBeenCalled(); a.hide(); a.hide(); expect(a.reload).toHaveBeenCalledOnce(); });
  it("not while a sheet is open or a field holds words, also out of sight", () => { let rest = false; const a = make(() => rest); a.fire("controllerchange"); a.hide(); a.minute(); expect(a.reload).not.toHaveBeenCalled(); rest = true; a.minute(); expect(a.reload).toHaveBeenCalledOnce(); });
  it("a kitchen's page that is never out of sight takes it at the first quiet minute, not under a finger", () => { const a = make(() => true); a.fire("controllerchange"); a.fire("pointerdown"); a.minute(); expect(a.reload).not.toHaveBeenCalled(); const t = Date.now(); vi.spyOn(Date, "now").mockReturnValue(t + 61_000); a.minute(); expect(a.reload).toHaveBeenCalledOnce(); vi.restoreAllMocks(); });
  it("knows what being in the middle of something is", () => {
    const doc = (dialog: boolean, inputs: { type: string; value: string }[]) => ({ querySelector: () => (dialog ? {} : null), querySelectorAll: () => inputs }) as never;
    expect([atRest(doc(false, [{ type: "search", value: "dal" }, { type: "checkbox", value: "on" }])), atRest(doc(true, [])), atRest(doc(false, [{ type: "tel", value: "98" }]))]).toEqual([true, false, false]);
  });
});
