import { test } from "node:test";
import assert from "node:assert/strict";
import type { HealthOrder, HealthPing } from "./health";
import { HEALTH_PARAMS } from "./health.params";
import { healthCheckOrder } from "./healthCheckOrder";

const T0 = Date.parse("2026-12-10T13:00:00+05:30");
const at = (min: number, s = 0) => new Date(T0 + (min * 60 + s) * 1000).toISOString();
/** A ping every 10 s from pick-up (13:25) to delivery (13:42), with accuracy 12 m; none strictly inside [skipFrom, skipTo] seconds after the pick-up. */
const pings = (skipFrom = -1, skipTo = -1): HealthPing[] => {
  const out: HealthPing[] = [];
  for (let s = 0; s <= 17 * 60; s += 10) if (!(s > skipFrom && s < skipTo)) out.push({ at: at(25, s), lat: 25.61, lng: 85.14, accuracyM: 12 });
  return out;
};
const clean = (o: Partial<HealthOrder> = {}): HealthOrder => ({
  orderId: "o-110", kitchenId: "k-hsr", day: "2026-12-10", status: "delivered", closedWithoutCode: false, synthetic: false, pings: pings(),
  steps: { placed: at(0), accepted: at(1), preparing: at(2), ready: at(20), picked_up: at(25), arriving: at(38), delivered: at(42) }, ...o,
});
const late = (o: Partial<HealthOrder> = {}) => clean({ steps: { ...clean().steps, ready: at(24, 50) }, ...o });
const names = (o: HealthOrder) => healthCheckOrder(o, HEALTH_PARAMS).map((f) => f.check);

test("a late Ready and a 140 s silence give exactly ping_gap and ready_at_pickup", () => {
  assert.deepEqual(names(late({ pings: pings(300, 440) })), ["ping_gap", "ready_at_pickup"]);
});

test("a clean order gives no finding", () => {
  assert.deepEqual(healthCheckOrder(clean(), HEALTH_PARAMS), []);
});

test("cancelled before the pick-up: no ping rule runs, the list is empty", () => {
  assert.deepEqual(healthCheckOrder(clean({ status: "cancelled", pings: [], steps: { placed: at(0), accepted: at(1) } }), HEALTH_PARAMS), []);
});

test("the same order twice gives the same list, sorted by check name", () => {
  const o = late({ pings: pings(300, 440), steps: { ...late().steps, arriving: undefined, preparing: undefined } });
  const a = healthCheckOrder(o, HEALTH_PARAMS), b = healthCheckOrder(o, HEALTH_PARAMS);
  assert.deepEqual(a, b);
  const checks = a.map((f) => f.check);
  assert.deepEqual(checks, [...checks].sort());
  assert.deepEqual(checks, ["missing_step", "missing_step", "ping_gap", "ready_at_pickup"]);
  assert.deepEqual(a.slice(0, 2).map((f) => f.detail.step), ["arriving", "preparing"]);
});

test("a synthetic kitchen's order gives no finding", () => {
  assert.deepEqual(healthCheckOrder(late({ synthetic: true }), HEALTH_PARAMS), []);
});
