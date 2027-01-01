import { test } from "node:test";
import assert from "node:assert/strict";
import { HEALTH_PARAMS } from "./health.params";

test("the shipped numbers of data_health@1", () => {
  assert.deepEqual({ ...HEALTH_PARAMS }, {
    version: "data_health@1", readyToPickupMinS: 30, arrivingToDeliveredMinS: 30, minCookS: 60,
    pingGapMaxS: 90, accuracyMaxM: 50, weakShareMax: 0.3, speedMaxKmh: 80, outcomeMaxH: 24,
  });
});

test("the version has the agreed form", () => {
  assert.match(HEALTH_PARAMS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
});

test("the object is frozen, so a number cannot be changed", () => {
  assert.equal(Object.isFrozen(HEALTH_PARAMS), true);
  try { (HEALTH_PARAMS as { readyToPickupMinS: number }).readyToPickupMinS = 5; } catch { /* strict mode throws; either way it must not change */ }
  assert.equal(HEALTH_PARAMS.readyToPickupMinS, 30);
});
