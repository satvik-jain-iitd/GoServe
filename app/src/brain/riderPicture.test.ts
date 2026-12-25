import { test } from "node:test";
import assert from "node:assert/strict";
import { checkRiderPicture, type RiderEntry, type RiderPicture } from "./riderPicture";
import { RIDER_RULE_PARAMS } from "./rider.params";

const r = (id: string, o: Partial<RiderEntry> = {}): RiderEntry => ({ id, free: true, metres: 400, tripsToday: 2, pingAgeS: 20, rank: null, ...o });
const pic = (o: Partial<RiderPicture> = {}): RiderPicture => ({
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: "2026-12-11T13:05:00+05:30", waitedS: 2, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: 4, riders: [r("r1"), r("r2"), r("r3")], ...o,
});

test("a full picture passes and keeps the riders in order", () => {
  const got = checkRiderPicture(pic(), RIDER_RULE_PARAMS);
  assert.equal(got.ok, true);
  if (got.ok) assert.deepEqual(got.picture.riders.map((x) => x.id), ["r1", "r2", "r3"]);
});

test("11 riders are refused", () => {
  const riders = Array.from({ length: 11 }, (_, i) => r(`r${i + 1}`));
  assert.deepEqual(checkRiderPicture(pic({ riders }), RIDER_RULE_PARAMS), { ok: false, reason: "too_many_riders", path: "riders" });
  assert.equal(checkRiderPicture(pic({ riders: riders.slice(0, 10) }), RIDER_RULE_PARAMS).ok, true);
});

test("a name, phone, lat or lng on a rider is refused", () => {
  for (const key of ["name", "phone", "lat", "lng", "Address"]) {
    const p = pic();
    (p.riders[0] as Record<string, unknown>)[key] = "x";
    assert.deepEqual(checkRiderPicture(p, RIDER_RULE_PARAMS), { ok: false, reason: "personal_field", path: `riders.0.${key}` }, key);
  }
  const extra = pic();
  (extra.riders[1] as Record<string, unknown>).colour = "red";
  assert.deepEqual(checkRiderPicture(extra, RIDER_RULE_PARAMS), { ok: false, reason: "bad_field", path: "riders.1.colour" });
  assert.deepEqual(checkRiderPicture("x", RIDER_RULE_PARAMS), { ok: false, reason: "bad_field", path: "" });
  assert.deepEqual(checkRiderPicture({ ...pic(), riders: "r1" }, RIDER_RULE_PARAMS), { ok: false, reason: "bad_field", path: "riders" });
});

test("two riders with the same id are refused", () => {
  assert.deepEqual(checkRiderPicture(pic({ riders: [r("r1"), r("r1")] }), RIDER_RULE_PARAMS), { ok: false, reason: "duplicate_rider", path: "riders.1.id" });
});

test("no place sent keeps null, not 0", () => {
  const got = checkRiderPicture(pic({ riders: [r("r1", { metres: null, pingAgeS: null })] }), RIDER_RULE_PARAMS);
  assert.equal(got.ok, true);
  if (got.ok) {
    assert.equal(got.picture.riders[0].metres, null);
    assert.equal(got.picture.riders[0].pingAgeS, null);
  }
});
