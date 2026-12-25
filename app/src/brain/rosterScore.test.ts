import { test } from "node:test";
import assert from "node:assert/strict";
import type { RiderLedgerRow } from "./riderLedger";
import { ROSTER_PARAMS } from "./roster.params";
import { scoreRosterDay, scoreRosterSlot, type RosterVerdict } from "./rosterScore";

const row = (hh: string, x: Partial<RiderLedgerRow>): RiderLedgerRow => {
  const onlineMin = x.onlineMin ?? 0;
  return { slot: `2026-12-12T${hh}`, onlineMin, busyMin: 0, trips: 0, ordersReady: 0, ridersOnline: Math.round((onlineMin / 60) * 100) / 100, tripsPerRiderHour: null, idleShare: null, hole: null, ...x };
};

test("short when fewer riders were online than needed", () => {
  assert.deepEqual(scoreRosterSlot(row("13", { ordersReady: 6, onlineMin: 120 }), ROSTER_PARAMS), { slot: "2026-12-12T13", needHindsight: 4, online: 2, verdict: "short by 2" });
});

test("over when more riders were online", () => {
  assert.equal(scoreRosterSlot(row("16", { ordersReady: 1, onlineMin: 180 }), ROSTER_PARAMS).verdict, "over by 2");
});

test("a gap under half a rider is right", () => {
  assert.equal(scoreRosterSlot(row("12", { ordersReady: 3, onlineMin: 138 }), ROSTER_PARAMS).verdict, "right");
  assert.equal(scoreRosterSlot(row("12", { ordersReady: 3, onlineMin: 150 }), ROSTER_PARAMS).verdict, "over by 0.5");
});

test("a hole cannot be scored", () => {
  const v = scoreRosterSlot(row("14", { ordersReady: 3, onlineMin: 60, hole: "trip with no rider online" }), ROSTER_PARAMS);
  assert.deepEqual([v.verdict, v.needHindsight], ["cannot say", null]);
});

test("the day score in words", () => {
  const v = (verdict: string): RosterVerdict => ({ slot: "s", needHindsight: 1, online: 1, verdict });
  const day = [...Array(7).fill("right"), "short by 1", "short by 1", "over by 1", "over by 1"].map(v);
  assert.equal(scoreRosterDay(day), "7 of 11 right, 2 short, 2 over");
});
