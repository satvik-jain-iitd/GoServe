import { test } from "node:test";
import assert from "node:assert/strict";
import { riderLedgerOf, type RiderTrip } from "./riderLedger";
import type { RiderSession } from "./riderSessions";

const at = (hhmmIst: string, day = "2026-12-12") => { const [h, m] = hhmmIst.split(":").map(Number); const d = new Date(`${day}T00:00:00Z`); d.setUTCMinutes(h * 60 + m - 330); return d.toISOString(); };
let n = 0;
const trip = (rider: string | null, given: string | null, delivered: string | null, ready: string | null = null): RiderTrip =>
  ({ orderId: `o${++n}`, riderId: rider, readyAt: ready && at(ready), givenAt: given && at(given), deliveredAt: delivered && at(delivered) });
const session = (riderId: string, from: string, to: string, open = false): RiderSession => ({ riderId, from: at(from), to: at(to), minutes: 60, open });
const row = (l: ReturnType<typeof riderLedgerOf>, key: string) => l.rows.find((r) => r.slot === key)!;
const ab = [session("A", "13:00", "14:00"), session("B", "13:00", "14:00")];

test("two riders and three trips in the 13:00 hour", () => {
  const l = riderLedgerOf("2026-12-12", ab, [trip("A", "13:05", "13:35"), trip("A", "13:40", "13:58"), trip("B", "13:10", "13:32")]);
  assert.equal(l.rows.length, 24);
  assert.deepEqual(row(l, "2026-12-12T13"), { slot: "2026-12-12T13", onlineMin: 120, busyMin: 70, trips: 3, ordersReady: 0, ridersOnline: 2, tripsPerRiderHour: 1.5, idleShare: 0.42, hole: null });
  assert.deepEqual([l.sessions, l.openSessions, l.skippedTrips], [2, 0, 0]);
});

test("an empty hour has no rate", () => {
  const r = row(riderLedgerOf("2026-12-12", ab, []), "2026-12-12T03");
  assert.deepEqual([r.onlineMin, r.tripsPerRiderHour, r.idleShare], [0, null, null]);
});

test("a trip of a rider with no session is a hole", () => {
  const l = riderLedgerOf("2026-12-12", ab, [trip("Z", "13:05", "13:20")]);
  assert.equal(row(l, "2026-12-12T13").hole, "trip with no rider online");
  assert.equal(row(l, "2026-12-12T14").hole, null);
});

test("a trip with no delivered time adds no busy minutes", () => {
  const l = riderLedgerOf("2026-12-12", ab, [trip("A", "13:05", null)]);
  assert.equal(row(l, "2026-12-12T13").busyMin, 0);
  assert.equal(row(l, "2026-12-12T13").trips, 0);
  assert.equal(l.skippedTrips, 1);
});

test("orders that turned Ready are counted by their hour", () => {
  const l = riderLedgerOf("2026-12-12", ab, [trip("A", "13:05", "14:10", "13:00"), trip("A", "13:20", "14:20", "13:10"), trip("B", "13:55", "14:30", "13:50")]);
  assert.equal(row(l, "2026-12-12T13").ordersReady, 3);
  assert.equal(row(l, "2026-12-12T13").trips, 0);
  assert.equal(row(l, "2026-12-12T14").trips, 3);
});
