import { test } from "node:test";
import assert from "node:assert/strict";
import type { HealthOrder, HealthStep } from "./health";
import { HEALTH_PARAMS } from "./health.params";
import { healthOutOfOrder } from "./healthOutOfOrder";

const at = (hms: string) => `2026-12-10T${hms}+05:30`;
const order = (steps: Partial<Record<HealthStep, string>>, status: HealthOrder["status"] = "delivered"): HealthOrder =>
  ({ orderId: "o-104", kitchenId: "k1", day: "2026-12-10", status, steps, closedWithoutCode: false, synthetic: false, pings: null });
const run = (o: HealthOrder) => healthOutOfOrder(o, HEALTH_PARAMS);

test("accepted after ready, no preparing: one finding, -35 s, spoils cook_time", () => {
  const out = run(order({ accepted: at("13:10:40"), ready: at("13:10:05") }));
  assert.equal(out.length, 1);
  assert.equal(out[0].check, "out_of_order");
  assert.deepEqual(out[0].detail, { from: "accepted", to: "ready", seconds: -35 });
  assert.deepEqual(out[0].spoils, ["cook_time"]);
  assert.equal(out[0].orderId, "o-104");
});

test("arriving before picked_up: -60 s, spoils the ride and the door", () => {
  const out = run(order({ picked_up: at("13:30:00"), arriving: at("13:29:00") }));
  assert.equal(out.length, 1);
  assert.equal(out[0].detail.seconds, -60);
  assert.deepEqual(out[0].spoils, ["ride_time", "door_time"]);
});

test("seven steps, each later than the one before: no finding", () => {
  assert.deepEqual(run(order({
    placed: at("13:00:00"), accepted: at("13:01:00"), preparing: at("13:02:00"), ready: at("13:20:00"),
    picked_up: at("13:25:00"), arriving: at("13:38:00"), delivered: at("13:41:00"),
  })), []);
});

test("no preparing: accepted is compared with ready, no finding, no throw", () => {
  assert.deepEqual(run(order({ accepted: at("13:05:10"), ready: at("13:20:00") })), []);
});

test("two steps at the same second are not out of order", () => {
  assert.deepEqual(run(order({ ready: at("13:20:00"), picked_up: at("13:20:00") })), []);
});

test("a cancelled order is checked on the steps it has", () => {
  assert.equal(run(order({ placed: at("13:00:00"), accepted: at("12:59:00") }, "cancelled")).length, 1);
});
