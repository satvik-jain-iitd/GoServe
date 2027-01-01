import { test } from "node:test";
import assert from "node:assert/strict";
import type { HealthOrder, HealthPing } from "./health";
import { HEALTH_PARAMS } from "./health.params";
import { healthAccuracy } from "./healthAccuracy";

/** n pings one second apart from 13:25:00, inside the ride, each with the given accuracy. */
const pings = (accuracies: (number | null | undefined)[]): HealthPing[] =>
  accuracies.map((accuracyM, i) => ({ at: new Date(Date.parse("2026-12-10T13:25:00+05:30") + i * 1000).toISOString(), lat: 25.61, lng: 85.14, accuracyM }));
const many = (n: number, a: number | null | undefined) => Array.from({ length: n }, () => a);
const order = (p: HealthPing[] | null): HealthOrder => ({
  orderId: "o-108", kitchenId: "k1", day: "2026-12-10", status: "delivered", closedWithoutCode: false, synthetic: false, pings: p,
  steps: { picked_up: "2026-12-10T13:25:00+05:30", delivered: "2026-12-10T13:42:00+05:30" },
});
const run = (p: HealthPing[] | null) => healthAccuracy(order(p), HEALTH_PARAMS);

test("40 of 100 pings weak: weak_accuracy with share 0.4, spoils rider_track", () => {
  const out = run(pings([...many(40, 80), ...many(60, 12)]));
  assert.deepEqual(out.map((f) => f.check), ["weak_accuracy"]);
  assert.deepEqual(out[0].detail, { weakShare: 0.4, pings: 100 });
  assert.deepEqual(out[0].spoils, ["rider_track"]);
});

test("10 of 100 weak: no finding", () => {
  assert.deepEqual(run(pings([...many(10, 80), ...many(90, 12)])), []);
});

test("no accuracy on any ping: accuracy_missing, a note, and no weak_accuracy", () => {
  const out = run(pings([...many(50, undefined), ...many(50, null)]));
  assert.deepEqual(out.map((f) => f.check), ["accuracy_missing"]);
  assert.deepEqual(out[0].spoils, []);
  assert.equal(out[0].teach, true);
});

test("0 pings or pings not read: no finding", () => {
  assert.deepEqual(run([]), []);
  assert.deepEqual(run(null), []);
});

test("a share of exactly 0.3 is not weak: the line is above weakShareMax", () => {
  assert.deepEqual(run(pings([...many(30, 80), ...many(70, 12)])), []);
});

test("only pings with a number count in the share", () => {
  const out = run(pings([...many(20, 80), ...many(30, 12), ...many(50, null)]));
  assert.deepEqual(out[0].detail, { weakShare: 0.4, pings: 50 });
});

test("exactly 50 m is not weak", () => {
  assert.deepEqual(run(pings(many(10, 50))), []);
});
