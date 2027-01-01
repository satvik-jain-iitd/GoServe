import { test } from "node:test";
import assert from "node:assert/strict";
import { healthFinding, healthUsesOfStep, HEALTH_ORDER_CHECKS, HEALTH_SPOILS, HEALTH_STEP_USES, HEALTH_USES, type HealthFindingBase } from "./health";

const base: HealthFindingBase = { checkVersion: "data_health@1", day: "2026-12-10", orderId: "o-101" };

test("ready_at_pickup spoils cook_time and cannot teach", () => {
  const f = healthFinding("ready_at_pickup", base);
  assert.equal(f.check, "ready_at_pickup");
  assert.equal(f.orderId, "o-101");
  assert.equal(f.checkVersion, "data_health@1");
  assert.deepEqual(f.spoils, ["cook_time"]);
  assert.equal(f.teach, false);
  assert.deepEqual(f.detail, {});
});

test("accuracy_missing is a note: spoils nothing and can still teach", () => {
  const f = healthFinding("accuracy_missing", base);
  assert.deepEqual(f.spoils, []);
  assert.equal(f.teach, true);
});

test("an unknown check name throws and names the check", () => {
  assert.throws(() => healthFinding("not_a_check", base), /not_a_check/);
});

test("an explicit spoils list wins over the table, and is a copy", () => {
  const mine = ["ride_time", "door_time"] as const;
  const f = healthFinding("missing_step", base, { step: "arriving" }, mine);
  assert.deepEqual(f.spoils, ["ride_time", "door_time"]);
  assert.equal(f.teach, false);
  assert.notEqual(f.spoils, mine);
  f.spoils.push("cook_time");
  assert.deepEqual(HEALTH_SPOILS.ready_at_pickup, ["cook_time"]);
  assert.deepEqual(healthFinding("ready_at_pickup", base).spoils, ["cook_time"]);
});

test("base keys that are undefined are left out", () => {
  const f = healthFinding("ping_gap", { checkVersion: "data_health@1", day: "2026-12-10", orderId: undefined });
  assert.equal("orderId" in f, false);
  assert.equal("kitchenId" in f, false);
});

test("the step table: which time uses which two steps", () => {
  assert.deepEqual(HEALTH_STEP_USES.cook_time, ["accepted", "ready"]);
  assert.deepEqual(HEALTH_STEP_USES.ride_time, ["picked_up", "arriving"]);
  assert.deepEqual(HEALTH_STEP_USES.door_time, ["arriving", "delivered"]);
  assert.deepEqual(HEALTH_STEP_USES.total_time, ["placed", "delivered"]);
});

test("healthUsesOfStep: arriving feeds the ride and the door; preparing feeds nothing", () => {
  assert.deepEqual(healthUsesOfStep("arriving"), ["ride_time", "door_time"]);
  assert.deepEqual(healthUsesOfStep("preparing"), []);
});

test("11 order checks, and every one, plus no_outcome, has a spoils entry", () => {
  assert.equal(HEALTH_ORDER_CHECKS.length, 11);
  for (const c of [...HEALTH_ORDER_CHECKS, "no_outcome"]) assert.ok(c in HEALTH_SPOILS, c);
});

test("HEALTH_USES in its fixed order", () => {
  assert.deepEqual(HEALTH_USES, ["cook_time", "ride_time", "door_time", "total_time", "rider_track", "decision_line"]);
});
