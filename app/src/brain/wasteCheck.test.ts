import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteCheck } from "./wasteCheck";
import { WASTE_PARAMS } from "./waste.params";
import type { WasteRow } from "./wasteRow";

const r = (there: number, notExplained: number, note: WasteRow["note"] = null): WasteRow => ({
  dishId: "d-dal", dishName: "Dal Tadka", carriedIn: 0, cooked: there, sold: 0, lost: 0, left: 0, went: null,
  there, countedLeft: 0, notExplained, share: 0, note,
});

test("a small gap is fine", () => {
  assert.deepEqual(wasteCheck(r(40, 1), WASTE_PARAMS), { state: "ok", words: null });
});

test("a big gap asks for a check", () => {
  assert.deepEqual(wasteCheck(r(40, 7), WASTE_PARAMS), { state: "check", words: "7 plates not explained" });
});

test("selling more than was there asks for a check", () => {
  assert.deepEqual(wasteCheck(r(40, -5), WASTE_PARAMS), { state: "check", words: "sold 5 more than was cooked" });
});

test("3 plates or fewer is never flagged", () => {
  assert.equal(wasteCheck(r(10, 3), WASTE_PARAMS).state, "ok");
  assert.equal(wasteCheck(r(10, 4), WASTE_PARAMS).state, "check");
});

test("a gap within the share of what was there is fine", () => {
  assert.equal(wasteCheck(r(100, 10), WASTE_PARAMS).state, "ok");
  assert.equal(wasteCheck(r(100, 11), WASTE_PARAMS).state, "check");
});

test("1 plate is 'plate'", () => {
  const p = { ...WASTE_PARAMS, gapPlates: 0 };
  assert.equal(wasteCheck(r(5, 4), p).words, "4 plates not explained");
  assert.equal(wasteCheck(r(5, 1), p).words, "1 plate not explained");
});

test("a row with no count is not checked", () => {
  const row = { ...r(0, 0, "not counted"), there: null, notExplained: null };
  assert.deepEqual(wasteCheck(row, WASTE_PARAMS), { state: "not counted", words: null });
});
