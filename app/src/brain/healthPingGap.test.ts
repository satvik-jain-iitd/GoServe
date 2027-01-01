import { test } from "node:test";
import assert from "node:assert/strict";
import type { HealthOrder, HealthPing } from "./health";
import { HEALTH_PARAMS } from "./health.params";
import { healthPingGap, healthRidePings } from "./healthPingGap";

const at = (hms: string) => `2026-12-10T${hms}+05:30`;
const sec = (hms: string) => { const [h, m, s] = hms.split(":").map(Number); return h * 3600 + m * 60 + s; };
const hms = (n: number) => [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map((x) => String(x).padStart(2, "0")).join(":");
/** Pings every 10 s from `from` to `to`, both in, none strictly inside the skip window. */
const every10 = (from: string, to: string, skip?: [string, string]): HealthPing[] => {
  const out: HealthPing[] = [];
  for (let n = sec(from); n <= sec(to); n += 10) {
    if (skip && n > sec(skip[0]) && n < sec(skip[1])) continue;
    out.push({ at: at(hms(n)), lat: 25.61, lng: 85.14, accuracyM: 12 });
  }
  return out;
};
const order = (pings: HealthPing[] | null, o: Partial<HealthOrder> = {}): HealthOrder => ({
  orderId: "o-107", kitchenId: "k1", day: "2026-12-10", status: "delivered", closedWithoutCode: false, synthetic: false, pings,
  steps: { picked_up: at("13:25:00"), delivered: at("13:42:00") }, ...o,
});
const run = (o: HealthOrder) => healthPingGap(o, HEALTH_PARAMS);

test("a ride with no ping: one no_pings that spoils rider_track", () => {
  const out = run(order([]));
  assert.deepEqual(out.map((f) => f.check), ["no_pings"]);
  assert.deepEqual(out[0].spoils, ["rider_track"]);
});

test("a 140 s silence: one ping_gap with longestGapS 140", () => {
  const out = run(order(every10("13:25:00", "13:42:00", ["13:30:00", "13:32:20"])));
  assert.deepEqual(out.map((f) => f.check), ["ping_gap"]);
  assert.deepEqual(out[0].detail, { longestGapS: 140 });
  assert.deepEqual(out[0].spoils, ["rider_track"]);
});

test("pings every 10 s for the whole ride: no finding", () => {
  assert.deepEqual(run(order(every10("13:25:00", "13:42:00"))), []);
});

test("the wait from the pick-up to the first ping counts", () => {
  assert.deepEqual(run(order(every10("13:27:00", "13:42:00")))[0].detail, { longestGapS: 120 });
});

test("the wait from the last ping to the delivery counts too", () => {
  assert.deepEqual(run(order(every10("13:25:00", "13:40:00")))[0].detail, { longestGapS: 120 });
});

test("pings not read (null) give no finding", () => {
  assert.deepEqual(run(order(null)), []);
});

test("a cancelled order, or one with no picked_up time, gives no finding", () => {
  assert.deepEqual(run(order([], { status: "cancelled" })), []);
  assert.deepEqual(run(order([], { steps: { delivered: at("13:42:00") } })), []);
});

test("a ping before the pick-up is not used", () => {
  const pings = [{ at: at("13:20:00"), lat: 25.61, lng: 85.14 }, ...every10("13:27:00", "13:42:00")];
  assert.equal(healthRidePings(order(pings))!.length, every10("13:27:00", "13:42:00").length);
  assert.deepEqual(run(order(pings))[0].detail, { longestGapS: 120 });
});

test("ride pings come sorted by time", () => {
  const p = every10("13:25:00", "13:25:30");
  assert.deepEqual(healthRidePings(order([...p].reverse())), p);
});
