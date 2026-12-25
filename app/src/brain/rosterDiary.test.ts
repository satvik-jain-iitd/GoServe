import { test } from "node:test";
import assert from "node:assert/strict";
import { ridersNeeded, type RosterSeen } from "./roster";
import { ROSTER_PARAMS } from "./roster.params";
import type { RosterRow } from "./rosterDay";
import { rosterDiaryLines } from "./rosterDiary";

const r = (x: Partial<RosterSeen> = {}): RosterRow => {
  const seen: RosterSeen = { now: "2026-12-11T20:00:00+05:30", slot: "2026-12-12T13", open: true, ordersExpected: 6, tripMin: 20, ...x };
  return { seen, decision: ridersNeeded(seen, ROSTER_PARAMS) };
};

test("one open hour makes one roster line", () => {
  const lines = rosterDiaryLines([r()]);
  assert.equal(lines.length, 1);
  const l = lines[0];
  assert.deepEqual([l.id, l.kind, l.at, l.ruleVersion], ["roster:city:2026-12-12T13", "roster", "2026-12-11T20:00:00+05:30", "roster@1"]);
  assert.deepEqual([l.seen.ordersExpected, l.seen.tripMin, l.seen.open, l.seen.slot, l.chose.riders], [6, 20, true, "2026-12-12T13", 4]);
});

test("the same row gives the same id", () => {
  assert.equal(rosterDiaryLines([r()])[0].id, rosterDiaryLines([r()])[0].id);
});

test("a closed hour makes no line", () => {
  assert.deepEqual(rosterDiaryLines([r({ open: false })]), []);
});

test("a roster line has no order and no kitchen", () => {
  const l = rosterDiaryLines([r()])[0];
  assert.ok(!("orderId" in l) && !("kitchenId" in l));
});
