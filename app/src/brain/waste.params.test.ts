import { test } from "node:test";
import assert from "node:assert/strict";
import { WASTE_PARAMS, checkWasteParams } from "./waste.params";
import { PARAMS_VERSION } from "./params";

test("the first numbers are version 1", () => {
  assert.deepEqual(
    { ...WASTE_PARAMS, lostFates: [...WASTE_PARAMS.lostFates] },
    { version: "waste_ledger@1", goal: 0.08, lostFates: ["thrown", "staff_meal", "given_away"], gapPlates: 3, gapShare: 0.1, minRankCooked: 10, keptCarryDays: 1 },
  );
  assert.equal(Object.isFrozen(WASTE_PARAMS), true);
  assert.equal(Object.isFrozen(WASTE_PARAMS.lostFates), true);
});

test("kept is never counted as left over", () => {
  assert.equal(WASTE_PARAMS.lostFates.includes("kept"), false);
});

test("the version has the agreed form", () => {
  assert.match(WASTE_PARAMS.version, PARAMS_VERSION);
});

test("a goal outside 0 to 1 is refused", () => {
  assert.equal(checkWasteParams({ ...WASTE_PARAMS, goal: 1.2 }), "goal must be above 0 and below 1");
  assert.equal(checkWasteParams({ ...WASTE_PARAMS, goal: 0 }), "goal must be above 0 and below 1");
});

test("a bad version is refused", () => {
  assert.equal(checkWasteParams({ ...WASTE_PARAMS, version: "" }), "version must look like waste_ledger@1");
  assert.equal(checkWasteParams({ ...WASTE_PARAMS, version: "waste-1" }), "version must look like waste_ledger@1");
  assert.equal(checkWasteParams(WASTE_PARAMS), null);
});

test("counts are whole and the share is below 1", () => {
  assert.equal(checkWasteParams({ ...WASTE_PARAMS, gapPlates: 2.5 }), "gapPlates, minRankCooked and keptCarryDays must be whole, 0 or more");
  assert.equal(checkWasteParams({ ...WASTE_PARAMS, keptCarryDays: -1 }), "gapPlates, minRankCooked and keptCarryDays must be whole, 0 or more");
  assert.equal(checkWasteParams({ ...WASTE_PARAMS, gapShare: 1 }), "gapShare must be 0 or more and below 1");
});
