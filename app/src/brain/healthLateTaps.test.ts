import { test } from "node:test";
import assert from "node:assert/strict";
import type { HealthOrder, HealthStep } from "./health";
import { HEALTH_PARAMS } from "./health.params";
import { healthLateTaps } from "./healthLateTaps";

const at = (hms: string) => `2026-12-10T${hms}+05:30`;
const P = { ...HEALTH_PARAMS, version: "data_health@0" };
const order = (steps: Partial<Record<HealthStep, string>>): HealthOrder =>
  ({ orderId: "o-105", kitchenId: "k1", day: "2026-12-10", status: "delivered", steps, closedWithoutCode: false, synthetic: false, pings: null });
const run = (steps: Partial<Record<HealthStep, string>>) => healthLateTaps(order(steps), P);

test("ready 10 s before the pick-up: ready_at_pickup, spoils cook_time", () => {
  const out = run({ ready: at("13:24:50"), picked_up: at("13:25:00") });
  assert.equal(out.length, 1);
  assert.equal(out[0].check, "ready_at_pickup");
  assert.deepEqual(out[0].detail, { seconds: 10 });
  assert.deepEqual(out[0].spoils, ["cook_time"]);
  assert.equal(out[0].checkVersion, "data_health@0");
});

test("ready 300 s before the pick-up: no finding", () => {
  assert.deepEqual(run({ ready: at("13:20:00"), picked_up: at("13:25:00") }), []);
});

test("arriving 15 s before delivered: arriving_at_door, spoils the ride and the door", () => {
  const out = run({ arriving: at("13:41:45"), delivered: at("13:42:00") });
  assert.equal(out.length, 1);
  assert.equal(out[0].check, "arriving_at_door");
  assert.deepEqual(out[0].detail, { seconds: 15 });
  assert.deepEqual(out[0].spoils, ["ride_time", "door_time"]);
});

test("a 40 s cook: cook_too_short, spoils cook_time", () => {
  const out = run({ accepted: at("13:05:10"), ready: at("13:05:50") });
  assert.equal(out.length, 1);
  assert.equal(out[0].check, "cook_too_short");
  assert.deepEqual(out[0].detail, { seconds: 40 });
  assert.deepEqual(out[0].spoils, ["cook_time"]);
});

test("exactly 30 s is not a late tap", () => {
  assert.deepEqual(run({ ready: at("13:24:30"), picked_up: at("13:25:00") }), []);
});

test("a gap below 0 is out_of_order's job, not a late tap", () => {
  assert.deepEqual(run({ ready: at("13:25:05"), picked_up: at("13:25:00") }), []);
});

test("a missing time gives no finding for that pair", () => {
  assert.deepEqual(run({ picked_up: at("13:25:00") }), []);
});

test("findings come in table order: ready_at_pickup, arriving_at_door, cook_too_short", () => {
  const out = run({ accepted: at("13:05:10"), ready: at("13:05:50"), picked_up: at("13:06:00"), arriving: at("13:20:00"), delivered: at("13:20:10") });
  assert.deepEqual(out.map((f) => f.check), ["ready_at_pickup", "arriving_at_door", "cook_too_short"]);
});
