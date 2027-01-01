import { test } from "node:test";
import assert from "node:assert/strict";
import { READY_TIME_PARAMS, READY_FIXED_PARAMS, checkReadyTimeParams } from "./readyTime.params";

test("the shipped numbers match the web kitchen_prep_seconds (14 days, 30 orders, 15 min)", () => {
  const { version, windowDays, minOrders, defaultPrepMin } = READY_TIME_PARAMS;
  assert.deepEqual({ version, windowDays, minOrders, defaultPrepMin }, { version: "ready_median@1", windowDays: 14, minOrders: 30, defaultPrepMin: 15 });
});

test("the shipped trust, score and gate numbers are version 1", () => {
  const p = READY_TIME_PARAMS;
  assert.equal(p.minPrepMin, 1);
  assert.equal(p.maxPrepMin, 90);
  assert.equal(p.maxFixedMin, 180);
  assert.equal(p.withinMin, 3);
  assert.equal(p.lateMin, 5);
  assert.equal(p.maxDroppedShare, 0.2);
  assert.equal(p.gateMinOrders, 200);
  assert.equal(p.gateGain, 0.15);
  assert.equal(READY_FIXED_PARAMS.version, "ready_fixed@1");
});

test("both versions have the agreed form, and both objects are frozen", () => {
  assert.match(READY_TIME_PARAMS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
  assert.match(READY_FIXED_PARAMS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
  assert.ok(Object.isFrozen(READY_TIME_PARAMS) && Object.isFrozen(READY_FIXED_PARAMS));
});

test("minOrders 0 is refused", () => {
  assert.equal(checkReadyTimeParams({ ...READY_TIME_PARAMS, minOrders: 0 }), "minOrders must be 1 or more");
});

test("an empty version is refused, the shipped object passes", () => {
  assert.equal(checkReadyTimeParams({ ...READY_TIME_PARAMS, version: "" }), "version is empty");
  assert.equal(checkReadyTimeParams(READY_TIME_PARAMS), null);
});
