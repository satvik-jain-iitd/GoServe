import { describe, expect, it, vi } from "vitest";
import { askFor, readEnd, sayOrder, WHY_CANCEL } from "../../src/lib/orderEnd";

const rpc = (data: unknown, error: unknown = null) => ({ rpc: vi.fn(async () => ({ data, error })) }) as never;
describe("what is asked after the meal", () => {
  it("the question follows the stars", () => {
    expect([1, 2, 3, 4, 5].map((n) => askFor("food", n, 2).question)).toEqual(["Sorry. What went wrong?", "Sorry. What went wrong?", "What could be better?", "What could be better?", "What did you love?"]);
  });
  it("a dish is asked for only when there is more than one, and only after a bad or a perfect meal", () => {
    expect([1, 4, 5].map((n) => askFor("food", n, 2).dish)).toEqual(["Which dish?", null, "Which one most?"]);
    expect([askFor("food", 1, 1).dish, askFor("rider", 1, 2).dish]).toEqual([null, null]);
  });
  it("a photo only where the food was bad", () => { expect([askFor("food", 2, 1).photo, askFor("food", 3, 1).photo, askFor("rider", 1, 1).photo]).toEqual([true, false, false]); });
  it("always six answers, each once, Something else last", () => {
    for (const about of ["food", "rider"] as const) for (const n of [1, 3, 5]) { const r = askFor(about, n, 1).reasons; expect(new Set(r.map((x) => x[0])).size).toBe(6); expect(r.at(-1)).toEqual(["other", "pen", "Something else"]); }
    expect(WHY_CANCEL).toHaveLength(4);
  });
});
describe("the server's side", () => {
  it("an order nobody has rated reads as empty, never as a crash", async () => { expect(await readEnd(rpc(null), "o")).toMatchObject({ food: null, rider: null, said: {}, complaint: null, back: null }); });
  it("a read that failed is said, so stars that may exist are not shown as missing", async () => { await expect(readEnd(rpc(null, new Error("down")), "o")).rejects.toThrow("down"); });
  it("gives the complaint's number, and throws when it was not saved", async () => {
    expect(await sayOrder(rpc({ ok: true, complaint: 1001 }), "o", { about: "food", reasons: ["cold"] })).toBe(1001);
    expect(await sayOrder(rpc({ ok: true, complaint: null }), "o", { about: "rider", reasons: [] })).toBeNull();
    await expect(sayOrder(rpc({ ok: false, error: "no_stars" }), "o", { about: "food", reasons: [] })).rejects.toThrow("no_stars");
  });
});
