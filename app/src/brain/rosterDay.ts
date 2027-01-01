// A4-S09: a day's roster: one row per India hour, from the first open hour to the last, with ridersNeeded run for each.
// An hour is open when an active kitchen is open for any part of it. Closing at or before opening means open past midnight,
// the same wrap as native isOpenNow (packages/api-client/src/live.ts). No hours means open all day.
import type { Decision } from "./diary";
import { ridersNeeded, type RosterChose, type RosterSeen } from "./roster";
import type { RosterParams } from "./roster.params";
import type { IsoTime, IstDay, SlotKey } from "./time";

/** 'HH:MM' or 'HH:MM:SS', India clock. */
export type RosterKitchen = { id: string; active: boolean; opensAt: string | null; closesAt: string | null };
export type RosterDaySeen = { now: IsoTime; day: IstDay; kitchens: RosterKitchen[]; ordersBySlot: Record<SlotKey, number | null>; tripMin: number };
export type RosterRow = { seen: RosterSeen; decision: Decision<RosterChose> };

const DAY_MIN = 1440;
const clockMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

function openInHour(k: RosterKitchen, h: number): boolean {
  if (!k.active) return false;
  if (!k.opensAt || !k.closesAt) return true;
  const from = clockMin(k.opensAt), to = clockMin(k.closesAt), lo = h * 60, hi = lo + 60;
  const overlaps = (a: number, b: number) => a < hi && b > lo;
  return from < to ? overlaps(from, to) : overlaps(from, DAY_MIN) || overlaps(0, to);
}

export function rosterDayOf(seen: RosterDaySeen, params: RosterParams): RosterRow[] {
  const open = Array.from({ length: 24 }, (_, h) => seen.kitchens.some((k) => openInHour(k, h)));
  const first = open.indexOf(true), last = open.lastIndexOf(true);
  if (first < 0) return [];
  const rows: RosterRow[] = [];
  for (let h = first; h <= last; h++) {
    const slot = `${seen.day}T${String(h).padStart(2, "0")}`;
    const s: RosterSeen = { now: seen.now, slot, open: open[h], ordersExpected: seen.ordersBySlot[slot] ?? null, tripMin: seen.tripMin };
    rows.push({ seen: s, decision: ridersNeeded(s, params) });
  }
  return rows;
}
