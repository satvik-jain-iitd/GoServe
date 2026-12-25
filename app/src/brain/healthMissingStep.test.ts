import { test } from "node:test";
import assert from "node:assert/strict";
import type { HealthOrder, HealthStep } from "./health";
import { HEALTH_PARAMS } from "./health.params";
import { healthMissingStep } from "./healthMissingStep";

const at = (hms: string) => `2026-12-10T${hms}+05:30`;
const FULL: Record<HealthStep, string> = {
  placed: at("13:00:00"), accepted: at("13:01:00"), preparing: at("13:02:00"), ready: at("13:20:00"),
  picked_up: at("13:25:00"), arriving: at("13:38:00"), delivered: at("13:41:00"),
};
const order = (drop: HealthStep[] = [], o: Partial<HealthOrder> = {}): HealthOrder => ({
  orderId: "o-102", kitchenId: "k1", day: "2026-12-10", status: "delivered", closedWithoutCode: false, synthetic: false, pings: null,
  steps: Object.fromEntries(Object.entries(FULL).filter(([s]) => !drop.includes(s as HealthStep))), ...o,
});
const short = (o: HealthOrder) => healthMissingStep(o, HEALTH_PARAMS).map((f) => ({ check: f.check, detail: f.detail, spoils: f.spoils }));

test("no arriving: one missing_step that spoils the ride and the door", () => {
  assert.deepEqual(short(order(["arriving"])), [{ check: "missing_step", detail: { step: "arriving" }, spoils: ["ride_time", "door_time"] }]);
  const [f] = healthMissingStep(order(["arriving"]), HEALTH_PARAMS);
  assert.equal(f.orderId, "o-102");
  assert.equal(f.kitchenId, "k1");
  assert.equal(f.checkVersion, "data_health@1");
  assert.equal(f.day, "2026-12-10");
});

test("all seven steps: no finding", () => {
  assert.deepEqual(healthMissingStep(order(), HEALTH_PARAMS), []);
});

test("a cancelled order is skipped", () => {
  assert.deepEqual(healthMissingStep(order([], { status: "cancelled", steps: { placed: at("13:00:00") } }), HEALTH_PARAMS), []);
});

test("no ready and no arriving: two findings, ready first, spoiling cook_time", () => {
  const out = short(order(["ready", "arriving"]));
  assert.equal(out.length, 2);
  assert.deepEqual(out[0], { check: "missing_step", detail: { step: "ready" }, spoils: ["cook_time"] });
  assert.deepEqual(out[1].detail, { step: "arriving" });
});

test("no preparing: one finding that spoils nothing", () => {
  assert.deepEqual(short(order(["preparing"])), [{ check: "missing_step", detail: { step: "preparing" }, spoils: [] }]);
});
