// A page that starts again must really start again (24 Dec 2026). Another person signed in on this phone: the memory was cleared and a reload was asked for, but the sheet with the code closed in the same
// moment and took its Back step away, and a step in the history cancels a reload. So 6 times in 16 the next person saw the last one's address and bag.
import { beforeEach, describe, expect, it, vi } from "vitest";

let did: string[], pop: ((e: { state: unknown }) => void)[];
const load = async () => {
  vi.resetModules(); did = []; pop = [];
  vi.stubGlobal("window", { location: { pathname: "/customer/", search: "", hash: "", reload: () => did.push("reload") }, addEventListener: (n: string, f: never) => { if (n === "popstate") pop.push(f); },
    history: { state: null, go: (n: number) => did.push(`go ${n}`), back: () => did.push("back"), pushState: (_: unknown) => did.push("push"), replaceState: () => did.push("replace") } });
  return await import("../../src/lib/back");
};
beforeEach(() => { vi.useFakeTimers(); return () => { vi.useRealTimers(); vi.unstubAllGlobals(); }; });

describe("reloadPage", () => {
  it("after it nothing moves in the history any more, so nothing cancels it", async () => {
    const b = await load(); b.screenStep("menu", false); b.screenStep("bill", true); did = [];
    b.reloadPage(); b.screenStep("menu", false); b.screenStep("orders", true);
    expect(did).toEqual(["reload"]);
  });
  it("a step that is on its way lands first, then the page starts again, once", async () => {
    const b = await load(); b.screenStep("menu", false); b.screenStep("bill", true); did = [];
    b.screenStep("menu", false); b.reloadPage(); expect(did).toEqual(["go -1"]);
    pop.forEach((f) => f({ state: null })); expect(did).toEqual(["go -1", "reload"]);
    vi.runAllTimers(); b.reloadPage(); expect(did).toEqual(["go -1", "reload"]);
  });
  it("a step that never lands does not hold it back", async () => {
    const b = await load(); b.screenStep("menu", false); b.screenStep("bill", true); did = [];
    b.screenStep("menu", false); b.reloadPage(); vi.advanceTimersByTime(400); expect(did).toEqual(["go -1", "reload"]);
  });
  it("no page of ours reloads any other way", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const all = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(`${d}/${e.name}`) : [`${d}/${e.name}`]));
    expect(all("src").filter((f) => /\.tsx?$/.test(f) && f !== "src/lib/back.ts" && /location\.reload\(/.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});
