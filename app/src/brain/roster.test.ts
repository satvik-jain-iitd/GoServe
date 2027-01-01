import { test } from "node:test";
import assert from "node:assert/strict";
import { ridersNeeded, type RosterSeen } from "./roster";
import { ROSTER_PARAMS } from "./roster.params";

const seen = (x: Partial<RosterSeen> = {}): RosterSeen => ({ now: "2026-12-11T14:30:00.000Z", slot: "2026-12-12T13", open: true, ordersExpected: 6, tripMin: 20, ...x });

test("6 orders at 13:00 need 4 riders", () => {
  assert.deepEqual(ridersNeeded(seen(), ROSTER_PARAMS), { chose: { riders: 4, basis: "forecast", workMin: 150, perRiderMin: 42 }, ruleVersion: "roster@1" });
});

test("no orders still keeps the floor of one rider", () => {
  const { chose } = ridersNeeded(seen({ ordersExpected: 0 }), ROSTER_PARAMS);
  assert.deepEqual([chose.riders, chose.basis, chose.workMin], [1, "forecast", 0]);
});

test("a closed slot needs no rider", () => {
  const { chose } = ridersNeeded(seen({ open: false }), ROSTER_PARAMS);
  assert.deepEqual([chose.riders, chose.basis], [0, "closed"]);
});

test("no forecast gives the floor and says so", () => {
  for (const ordersExpected of [null, -2, Number.NaN]) {
    const { chose } = ridersNeeded(seen({ ordersExpected }), ROSTER_PARAMS);
    assert.deepEqual([chose.riders, chose.basis], [1, "no forecast"]);
  }
});

test("a longer trip needs more riders", () => {
  const { chose } = ridersNeeded(seen({ tripMin: 28 }), ROSTER_PARAMS);
  assert.deepEqual([chose.riders, chose.workMin], [5, 198]);
});
