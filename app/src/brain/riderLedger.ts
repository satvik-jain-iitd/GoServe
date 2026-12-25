// A4-S07: one row per India hour of a day: rider minutes online, busy minutes, trips, and the idle share.
// The two numbers of the Grubhub paper (Reyes et al. 2018): share of duty time on a job, orders per courier hour.
import type { RiderSession } from "./riderSessions";
import { minutesBySlot } from "./slotMinutes";
import { slotKeyOf, slotsOfDay, type IsoTime, type IstDay, type SlotKey } from "./time";

export type RiderTrip = { orderId: string; riderId: string | null; readyAt: IsoTime | null; givenAt: IsoTime | null; deliveredAt: IsoTime | null };
export type RiderLedgerRow = {
  slot: SlotKey; onlineMin: number; busyMin: number; trips: number; ordersReady: number;
  ridersOnline: number; tripsPerRiderHour: number | null; idleShare: number | null; hole: string | null;
};
export type RiderLedger = { day: IstDay; rows: RiderLedgerRow[]; sessions: number; openSessions: number; skippedTrips: number };

const round2 = (x: number) => Math.round(x * 100) / 100;

/** 24 rows. Trips count in the hour of deliveredAt, Ready orders in the hour of readyAt. A trip with no delivered time is skipped. */
export function riderLedgerOf(day: IstDay, sessions: readonly RiderSession[], trips: readonly RiderTrip[]): RiderLedger {
  const online = minutesBySlot(sessions.map((s) => ({ who: s.riderId, from: s.from, to: s.to })));
  const done = trips.filter((t): t is RiderTrip & { deliveredAt: IsoTime } => t.deliveredAt !== null);
  const busy = minutesBySlot(done.flatMap((t) => (t.givenAt ? [{ who: t.riderId ?? t.orderId, from: t.givenAt, to: t.deliveredAt }] : [])));
  const riders = new Set(sessions.map((s) => s.riderId));
  const count = (keys: SlotKey[]) => keys.reduce<Record<SlotKey, number>>((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {});
  const tripsIn = count(done.map((t) => slotKeyOf(t.deliveredAt)));
  const readyIn = count(trips.flatMap((t) => (t.readyAt ? [slotKeyOf(t.readyAt)] : [])));
  const holes = new Set(done.filter((t) => t.riderId === null || !riders.has(t.riderId)).map((t) => slotKeyOf(t.deliveredAt)));
  const rows = slotsOfDay(day).map(({ key }): RiderLedgerRow => {
    const onlineMin = online[key] ?? 0, busyMin = busy[key] ?? 0, n = tripsIn[key] ?? 0;
    return {
      slot: key, onlineMin, busyMin, trips: n, ordersReady: readyIn[key] ?? 0,
      ridersOnline: round2(onlineMin / 60),
      tripsPerRiderHour: onlineMin > 0 ? round2(n / (onlineMin / 60)) : null,
      idleShare: onlineMin > 0 ? round2(1 - busyMin / onlineMin) : null,
      hole: holes.has(key) ? "trip with no rider online" : null,
    };
  });
  return { day, rows, sessions: sessions.length, openSessions: sessions.filter((s) => s.open).length, skippedTrips: trips.length - done.length };
}
