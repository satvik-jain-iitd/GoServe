import { test } from "node:test";
import assert from "node:assert/strict";
import { LOST_DEMAND_PARAMS } from "./lostDemand.params";

test("the shipped numbers carry a version in the agreed form", () => {
  assert.match(LOST_DEMAND_PARAMS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
  assert.equal(LOST_DEMAND_PARAMS.version, "lost_demand@1");
});

test("the four numbers", () => {
  const { sameAskMin, recoverMin, minOpenMin, maxScale } = LOST_DEMAND_PARAMS;
  assert.deepEqual({ sameAskMin, recoverMin, minOpenMin, maxScale }, { sameAskMin: 30, recoverMin: 30, minOpenMin: 10, maxScale: 3 });
});

test("the object is frozen, so a change does not stick", () => {
  assert.equal(Object.isFrozen(LOST_DEMAND_PARAMS), true);
  try { (LOST_DEMAND_PARAMS as { maxScale: number }).maxScale = 9; } catch { /* strict mode throws; loose mode ignores */ }
  assert.equal(LOST_DEMAND_PARAMS.maxScale, 3);
});
