import { test } from "node:test";
import assert from "node:assert/strict";
import { staffNeed, type StaffNeedSeen } from "./staffNeed";
import { AUTOPILOT_PARAMS } from "./autopilot.params";

const sn = (o: Partial<StaffNeedSeen> = {}): StaffNeedSeen => ({ now: "2026-12-11T22:00:00+05:30", kitchenId: "k1", slot: "2026-12-12T13", open: true, ordersExpected: 21, ...o });

test("orders divided by orders a person handles, rounded up", () => {
  assert.deepEqual(staffNeed(sn(), AUTOPILOT_PARAMS), { chose: { staff: 3, basis: "forecast" }, ruleVersion: "staff_autopilot@1" });
});

test("never under the smallest crew", () => {
  assert.deepEqual(staffNeed(sn({ ordersExpected: 2 }), AUTOPILOT_PARAMS).chose, { staff: 2, basis: "forecast" });
});

test("a closed hour needs nobody", () => {
  assert.deepEqual(staffNeed(sn({ open: false }), AUTOPILOT_PARAMS).chose, { staff: 0, basis: "closed" });
  assert.deepEqual(staffNeed(sn({ open: false, ordersExpected: null }), AUTOPILOT_PARAMS).chose, { staff: 0, basis: "closed" });
});

test("no forecast falls back to the crew", () => {
  for (const ordersExpected of [null, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.deepEqual(staffNeed(sn({ ordersExpected }), AUTOPILOT_PARAMS).chose, { staff: 2, basis: "no forecast" });
  }
});
