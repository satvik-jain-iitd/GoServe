import { test } from "node:test";
import assert from "node:assert/strict";
import type { HealthOrder, HealthPing } from "./health";
import { HEALTH_PARAMS } from "./health.params";
import { healthMetres, healthPingJump } from "./healthPingJump";

const at = (s: number) => new Date(Date.parse("2026-12-10T13:30:00+05:30") + s * 1000).toISOString();
const p = (s: number, lat: number): HealthPing => ({ at: at(s), lat, lng: 85.14, accuracyM: 12 });
const order = (pings: HealthPing[]): HealthOrder => ({
  orderId: "o-109", kitchenId: "k1", day: "2026-12-10", status: "delivered", closedWithoutCode: false, synthetic: false, pings,
  steps: { picked_up: "2026-12-10T13:25:00+05:30", delivered: "2026-12-10T13:42:00+05:30" },
});
const run = (pings: HealthPing[]) => healthPingJump(order(pings), HEALTH_PARAMS);
const near = (actual: number, want: number, within: number) => assert.ok(Math.abs(actual - want) <= within, `${actual} not within ${within} of ${want}`);

test("healthMetres: 0.0036 degrees of latitude is about 400 m", () => {
  near(healthMetres({ lat: 25.61, lng: 85.14 }, { lat: 25.6136, lng: 85.14 }), 400, 2);
});

test("400 m in 10 s: one ping_jump, about 144 km/h, spoils rider_track", () => {
  const out = run([p(0, 25.61), p(10, 25.6136)]);
  assert.deepEqual(out.map((f) => f.check), ["ping_jump"]);
  near(out[0].detail.metres as number, 400, 2);
  assert.equal(out[0].detail.seconds, 10);
  near(out[0].detail.kmh as number, 144, 1);
  assert.equal(out[0].detail.jumps, 1);
  assert.deepEqual(out[0].spoils, ["rider_track"]);
});

test("80 m in 10 s (about 29 km/h): no finding", () => {
  assert.deepEqual(run([p(0, 25.61), p(10, 25.61072)]), []);
});

test("three jumps: one finding with jumps 3 and the numbers of the biggest", () => {
  const out = run([p(0, 25.61), p(10, 25.6136), p(20, 25.61), p(30, 25.6172)]);
  assert.equal(out.length, 1);
  assert.equal(out[0].detail.jumps, 3);
  near(out[0].detail.metres as number, 800, 4);
  near(out[0].detail.kmh as number, 288, 2);
  assert.equal(out[0].detail.seconds, 10);
});

test("two pings at the same second, about 300 m apart: seconds 0, speed over max(seconds, 1)", () => {
  const out = run([p(0, 25.61), p(0, 25.6127)]);
  assert.equal(out.length, 1);
  assert.equal(out[0].detail.seconds, 0);
  near(out[0].detail.kmh as number, 1080, 4);
  assert.ok(Number.isFinite(out[0].detail.kmh as number));
});

test("the detail holds no place", () => {
  const d = run([p(0, 25.61), p(10, 25.6136)])[0].detail;
  for (const k of Object.keys(d)) assert.ok(!/lat|lng/i.test(k), k);
});
