import { test } from "node:test";
import assert from "node:assert/strict";
import { riderLedgerDayNumber } from "./riderLedgerDay";
import type { RiderLedgerRow } from "./riderLedger";

const row = (o: Partial<RiderLedgerRow>): RiderLedgerRow => ({ slot: "2026-12-12T13", onlineMin: 0, busyMin: 0, trips: 0, ordersReady: 0, ridersOnline: 0, tripsPerRiderHour: null, idleShare: null, hole: null, ...o });
const three = [row({ onlineMin: 120, trips: 3 }), row({ onlineMin: 60, trips: 2 }), row({ onlineMin: 240, trips: 4 })];

test("9 trips in 7 rider hours is 1.29", () => {
  assert.deepEqual(riderLedgerDayNumber({ rows: three, openSessions: 0 }), { value: 1.29, notes: [] });
});

test("a hole is left out and said", () => {
  const rows = [...three, row({ onlineMin: 60, trips: 5, hole: "trip with no rider online" })];
  assert.deepEqual(riderLedgerDayNumber({ rows, openSessions: 0 }), { value: 1.29, notes: ["1 slot left out"] });
});

test("no minutes online cannot be counted", () => {
  assert.deepEqual(riderLedgerDayNumber({ rows: [row({}), row({ trips: 2 })], openSessions: 0 }), { value: null, notes: ["cannot be counted"] });
});

test("a session with no off time is said", () => {
  assert.deepEqual(riderLedgerDayNumber({ rows: three, openSessions: 1 }), { value: 1.29, notes: ["1 session had no off time"] });
});
