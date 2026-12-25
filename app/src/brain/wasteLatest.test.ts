import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteLatestLines } from "./wasteLatest";
import type { WasteLine } from "./wasteLine";

const line = (o: Partial<WasteLine> = {}): WasteLine => ({
  kitchenId: "k1", day: "2026-12-03", slot: "day", dishId: "d-dal", dishName: "Dal Tadka", cooked: 40, left: 6, went: "thrown", ...o,
});

test("the later save wins", () => {
  const out = wasteLatestLines([line({ cooked: 50, savedAt: "2026-12-03T22:25:00+05:30" }), line({ cooked: 40, savedAt: "2026-12-03T22:10:00+05:30" })]);
  assert.equal(out.length, 1);
  assert.equal(out[0].cooked, 50);
});

test("each dish and day keeps its own line", () => {
  assert.equal(wasteLatestLines([line(), line({ dishId: "d-rice" })]).length, 2);
  assert.equal(wasteLatestLines([line(), line({ day: "2026-12-04" })]).length, 2);
  assert.equal(wasteLatestLines([line(), line({ kitchenId: "k2" }), line({ slot: "lunch" })]).length, 3);
});

test("a tie goes to the later one in the list, and the input is not changed", () => {
  const at = "2026-12-03T22:10:00+05:30";
  const input = [line({ cooked: 40, savedAt: at }), line({ cooked: 41, savedAt: at })];
  const out = wasteLatestLines(input);
  assert.deepEqual(out.map((l) => l.cooked), [41]);
  assert.equal(input.length, 2);
  assert.equal(input[0].cooked, 40);
});

test("a line with no saved time loses to one with a time", () => {
  const timed = line({ cooked: 44, savedAt: "2026-12-03T22:10:00+05:30" });
  assert.equal(wasteLatestLines([timed, line({ cooked: 45 })])[0].cooked, 44);
  assert.equal(wasteLatestLines([line({ cooked: 45 }), timed])[0].cooked, 44);
});
