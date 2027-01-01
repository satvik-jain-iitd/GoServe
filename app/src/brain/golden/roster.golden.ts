// Epic A4 (A4-S11): a fixed, made-up test day for the roster and the rider ledger: 12 Dec 2026, one kitchen open
// 11:00 to 15:00 India time, riders A, B and C, 12 orders. Written from the story's example_data, word for word.
// Each order turns Ready at the minute it is given to the rider. The same day checks the SQL fill (A4-S16).
// The card names the on and off lines StateChange; the real F1 shape is ChangeLine.
import type { ChangeLine } from "../changeLine";
import type { RiderLedgerRow, RiderTrip } from "../riderLedger";
import type { RosterKitchen } from "../rosterDay";
import type { IstDay, SlotKey } from "../time";

const DAY = "2026-12-12";
const at = (hm: string) => new Date(`${DAY}T${hm}:00+05:30`).toISOString();
const slot = (h: number) => `${DAY}T${h}`;
const onOff = (id: string, turn: "on" | "off", hm: string): ChangeLine =>
  ({ thing: "rider", id, field: "online", old: turn !== "on", new: turn === "on", at: at(hm), role: "rider" });
const trip = (n: number, riderId: string, given: string, delivered: string): RiderTrip =>
  ({ orderId: `golden-roster-${String(n).padStart(2, "0")}`, riderId, readyAt: at(given), givenAt: at(given), deliveredAt: at(delivered) });

export const ROSTER_GOLDEN_DAY: {
  madeUp: true; day: IstDay; kitchens: RosterKitchen[]; ordersBySlot: Record<SlotKey, number | null>; lines: ChangeLine[]; trips: RiderTrip[];
  expected: { ridersNeeded: Record<SlotKey, number>; ledger: Record<SlotKey, Partial<RiderLedgerRow>>; dayNumber: number; verdicts: Record<SlotKey, string>; dayScore: string };
} = {
  madeUp: true,
  day: DAY,
  kitchens: [{ id: "golden-kitchen", active: true, opensAt: "11:00", closesAt: "15:00" }],
  ordersBySlot: { [slot(11)]: 1, [slot(12)]: 3, [slot(13)]: 6, [slot(14)]: 2 },
  lines: [onOff("A", "on", "11:00"), onOff("A", "off", "15:00"), onOff("B", "on", "12:00"), onOff("B", "off", "14:40"), onOff("C", "on", "12:40"), onOff("C", "off", "13:30")],
  trips: [
    trip(1, "A", "11:20", "11:40"), trip(2, "A", "12:05", "12:25"), trip(3, "B", "12:10", "12:32"), trip(4, "C", "12:40", "13:02"),
    trip(5, "A", "13:00", "13:20"), trip(6, "B", "13:02", "13:24"), trip(7, "C", "13:05", "13:27"), trip(8, "A", "13:25", "13:47"),
    trip(9, "B", "13:30", "13:52"), trip(10, "A", "13:50", "14:12"), trip(11, "B", "14:05", "14:25"), trip(12, "A", "14:20", "14:40"),
  ],
  expected: {
    ridersNeeded: { [slot(11)]: 1, [slot(12)]: 2, [slot(13)]: 4, [slot(14)]: 2 },
    ledger: {
      [slot(11)]: { onlineMin: 60, busyMin: 20, trips: 1, ordersReady: 1, ridersOnline: 1, tripsPerRiderHour: 1, idleShare: 0.67 },
      [slot(12)]: { onlineMin: 140, busyMin: 62, trips: 2, ordersReady: 3, ridersOnline: 2.33, tripsPerRiderHour: 0.86, idleShare: 0.56 },
      [slot(13)]: { onlineMin: 150, busyMin: 120, trips: 6, ordersReady: 6, ridersOnline: 2.5, tripsPerRiderHour: 2.4, idleShare: 0.2 },
      [slot(14)]: { onlineMin: 100, busyMin: 52, trips: 3, ordersReady: 2, ridersOnline: 1.67, tripsPerRiderHour: 1.8, idleShare: 0.48 },
    },
    dayNumber: 1.6,
    verdicts: { [slot(11)]: "right", [slot(12)]: "right", [slot(13)]: "short by 1.5", [slot(14)]: "right" },
    dayScore: "3 of 4 right, 1 short, 0 over",
  },
};
