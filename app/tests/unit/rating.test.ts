// Story #1680 (epic #2002): a tap on a star saves at once; one call at a time per row, so the last tap wins; a failed save puts the stars back.
import { describe, expect, it, vi } from "vitest";
import { rowSaver, type RowState } from "../../src/lib/rating";

const later = () => {
  let done!: (v: boolean) => void;
  const p = new Promise<boolean>((r) => { done = r; });
  return { p, done };
};
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("rowSaver", () => {
  it("a tap fills the stars at once and saves that score", async () => {
    const states: RowState[] = [];
    const save = vi.fn(async () => true);
    const row = rowSaver("food", null, save, (s) => states.push(s));
    row.tap(4);
    expect(states[0]).toEqual({ shown: 4, saved: null, busy: true, failed: false });
    await flush();
    expect(save).toHaveBeenCalledWith("food", 4);
    expect(states.at(-1)).toEqual({ shown: 4, saved: 4, busy: false, failed: false });
  });

  it("two quick taps, 3 then 5: one call at a time, and the last tap wins", async () => {
    const first = later(), second = later();
    const calls: number[] = [];
    const save = vi.fn((_f: string, n: number) => { calls.push(n); return calls.length === 1 ? first.p : second.p; });
    let last: RowState | null = null;
    const row = rowSaver("rider", null, save, (s) => { last = s; });
    row.tap(3);
    row.tap(5);
    expect(calls).toEqual([3]);   // the second tap waits for the first answer
    expect(last).toMatchObject({ shown: 5 });
    first.done(true); await flush();
    expect(calls).toEqual([3, 5]);
    second.done(true); await flush();
    expect(last).toEqual({ shown: 5, saved: 5, busy: false, failed: false });
  });

  it("taps 3, 4, 5 while the first is out: only the newest waiting tap is sent", async () => {
    const first = later();
    const calls: number[] = [];
    const save = vi.fn(async (_f: string, n: number) => { calls.push(n); return calls.length === 1 ? first.p : true; });
    const row = rowSaver("food", null, save, () => undefined);
    row.tap(3); row.tap(4); row.tap(5);
    first.done(true); await flush(); await flush();
    expect(calls).toEqual([3, 5]);
  });

  it("a failed save puts the last saved stars back and says it failed", async () => {
    let last: RowState | null = null;
    const row = rowSaver("food", 2, async () => false, (s) => { last = s; });
    row.tap(5);
    await flush();
    expect(last).toEqual({ shown: 2, saved: 2, busy: false, failed: true });
  });

  it("a save that throws (no network) is a failed save", async () => {
    let last: RowState | null = null;
    const row = rowSaver("food", null, async () => { throw new Error("offline"); }, (s) => { last = s; });
    row.tap(1);
    await flush();
    expect(last).toEqual({ shown: null, saved: null, busy: false, failed: true });
  });

  it("the star already saved sends nothing", async () => {
    const save = vi.fn(async () => true);
    const row = rowSaver("food", 4, save, () => undefined);
    row.tap(4);
    await flush();
    expect(save).not.toHaveBeenCalled();
  });

  it("each saved rating is counted once, with its field and score", async () => {
    const counted: unknown[] = [];
    const row = rowSaver("rider", null, async () => true, () => undefined, (p) => counted.push(p));
    row.tap(4);
    await flush();
    expect(counted).toEqual([{ field: "rider", score: 4 }]);
  });
});
