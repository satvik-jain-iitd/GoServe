import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteRow } from "./wasteRow";
import { WASTE_PARAMS } from "./waste.params";
import type { WasteFate, WasteLine } from "./wasteLine";

const dal = { dishId: "d-dal", dishName: "Dal Tadka" };
const ln = (cooked: number, left: number, went: WasteFate | null): WasteLine =>
  ({ kitchenId: "k1", day: "2026-12-03", slot: "day", ...dal, cooked, left, went });

test("a row adds up", () => {
  assert.deepEqual(wasteRow(dal, ln(40, 6, "thrown"), 0, 31, 2, WASTE_PARAMS), {
    dishId: "d-dal", dishName: "Dal Tadka", carriedIn: 0, cooked: 40, sold: 31, lost: 2, left: 6, went: "thrown",
    there: 40, countedLeft: 6, notExplained: 1, share: 0.15, note: null,
  });
});

test("carried food is part of what was there", () => {
  const r = wasteRow(dal, ln(60, 8, "thrown"), 4, 50, 0, WASTE_PARAMS);
  assert.equal(r.there, 64);
  assert.equal(r.share, 0.125);
});

test("kept food is not left over", () => {
  const r = wasteRow(dal, ln(40, 6, "kept"), 0, 31, 2, WASTE_PARAMS);
  assert.equal(r.countedLeft, 0);
  assert.equal(r.share, 0);
  assert.equal(r.notExplained, 1);
});

test("nothing cooked is not 0 percent", () => {
  const r = wasteRow(dal, ln(0, 0, null), 0, 0, 0, WASTE_PARAMS);
  assert.equal(r.share, null);
  assert.equal(r.note, "nothing cooked");
});

test("a dish sold with no count is not counted", () => {
  const r = wasteRow(dal, null, 0, 12, 0, WASTE_PARAMS);
  assert.deepEqual(
    { cooked: r.cooked, left: r.left, there: r.there, countedLeft: r.countedLeft, notExplained: r.notExplained, share: r.share, note: r.note, sold: r.sold },
    { cooked: null, left: null, there: null, countedLeft: null, notExplained: null, share: null, note: "not counted", sold: 12 },
  );
});
