import { test } from "node:test";
import assert from "node:assert/strict";
import { seatSeenCheck } from "./seatGuard";
import { DIARY_GUARD_PARAMS } from "./diaryGuard.params";

const keys = DIARY_GUARD_PARAMS.refusedWords;
const seen = () => ({ orderId: "o1", riders: [{ id: "r1", free: true, distance_m: 850, trips_done: 3 } as Record<string, unknown>] });

test("ids and numbers pass", () => {
  assert.deepEqual(keys, ["name", "phone", "email", "address", "house", "landmark", "lat", "lng"]);
  assert.deepEqual(seatSeenCheck(seen(), keys), { ok: true });
});

test("a phone on a rider is refused with its path", () => {
  const s = seen();
  s.riders[0].phone = "0000000000";
  assert.deepEqual(seatSeenCheck(s, keys), { ok: false, why: "personal_field", path: "riders.0.phone" });
});

test("a map point is refused at its first key", () => {
  assert.deepEqual(seatSeenCheck({ drop: { lat: 25.61, lng: 85.14 } }, keys), { ok: false, why: "personal_field", path: "drop.lat" });
});

test("a key written another way is caught", () => {
  for (const k of ["Phone", "Customer_Phone", "riderName", "drop_lat"]) {
    assert.deepEqual(seatSeenCheck({ a: 1, [k]: 1 }, keys), { ok: false, why: "personal_field", path: k }, k);
  }
});

test("late is not lat", () => {
  assert.deepEqual(seatSeenCheck({ late: true, lateByMin: 7 }, keys), { ok: true });
});
