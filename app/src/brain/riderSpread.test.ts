import { test } from "node:test";
import assert from "node:assert/strict";
import { riderSpread } from "./riderSpread";
import type { RiderChoice } from "./riderChoice";
import type { RiderPicture } from "./riderPicture";

const picture = {} as RiderPicture; // the spread never reads the picture
const choice = (pick: string, second: string | null): RiderChoice => ({ picture, pick, second: second === null ? null : { riderId: second, adviser: "nearest_fresh", version: "1", ms: 0 }, shelfWaitS: null });
const many = (n: number, id: string) => Array.from({ length: n }, () => id);
const picks = [...many(5, "r1"), ...many(5, "r2"), ...many(4, "r3")];
const seconds = [...many(9, "r1"), ...many(4, "r2"), ...many(1, "r3")];
const fourteen = picks.map((p, i) => choice(p, seconds[i]));

test("the pick: r1 5, r2 5, r3 4 gives gap 1", () => {
  assert.deepEqual(riderSpread(fourteen, "pick"), { counts: { r1: 5, r2: 5, r3: 4 }, gap: 1 });
});

test("the second answer: r1 9, r2 4, r3 1 gives gap 8", () => {
  assert.deepEqual(riderSpread(fourteen, "second"), { counts: { r1: 9, r2: 4, r3: 1 }, gap: 8 });
});

test("one rider only gives gap 0", () => {
  assert.deepEqual(riderSpread([choice("r1", null), choice("r1", null)], "pick"), { counts: { r1: 2 }, gap: 0 });
  assert.deepEqual(riderSpread([], "pick"), { counts: {}, gap: 0 });
});

test("none is not a rider and is not counted", () => {
  assert.deepEqual(riderSpread([choice("none", null), choice("r1", "none"), choice("r2", "r1")], "pick"), { counts: { r1: 1, r2: 1 }, gap: 0 });
  assert.deepEqual(riderSpread([choice("none", null), choice("r1", "none"), choice("r2", "r1")], "second"), { counts: { r1: 1 }, gap: 0 });
});
