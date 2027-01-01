import { test } from "node:test";
import assert from "node:assert/strict";
import type { HealthOrder } from "./health";
import { HEALTH_PARAMS } from "./health.params";
import { healthClosedWithoutCode } from "./healthClosedWithoutCode";

const order = (status: HealthOrder["status"], closedWithoutCode: boolean): HealthOrder =>
  ({ orderId: "o-106", kitchenId: "k1", day: "2026-12-10", status, steps: {}, closedWithoutCode, synthetic: false, pings: null });

test("delivered without the door code: one finding that spoils the door and total times", () => {
  const out = healthClosedWithoutCode(order("delivered", true), HEALTH_PARAMS);
  assert.equal(out.length, 1);
  assert.equal(out[0].check, "closed_without_code");
  assert.deepEqual(out[0].spoils, ["door_time", "total_time"]);
  assert.equal(out[0].orderId, "o-106");
});

test("delivered with the door code: no finding", () => {
  assert.deepEqual(healthClosedWithoutCode(order("delivered", false), HEALTH_PARAMS), []);
});

test("a cancelled order: no finding", () => {
  assert.deepEqual(healthClosedWithoutCode(order("cancelled", true), HEALTH_PARAMS), []);
});
