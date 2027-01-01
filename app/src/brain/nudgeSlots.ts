// 7-S02: the later slots a customer may pick, today only. The first start is now + minLeadMinutes, rounded up to a slot;
// no start is after now + reachMinutes; a slot must start and end inside the kitchen's hours.
// openAt is web kitchen_open_now (app/supabase/migrations/0041_kitchen_hours.sql:6-13, d7bd1305), the same rule as
// native isOpenNow (packages/api-client/src/live.ts). Brain cannot import api-client, so it keeps its own copy.
import type { NudgeParams } from "./nudge.params";
import { istDayOf, type IsoTime, type IstDay } from "./time";

/** 'HH:MM' or 'HH:MM:SS', India clock, as the kitchens row. */
export type NudgeHours = { open: boolean; active: boolean; opensAt: string | null; closesAt: string | null };
/** India offset form: '2026-12-11T13:30:00+05:30'. */
export type NudgeSlot = { from: IsoTime; to: IsoTime };

const IST_MIN = 330; // India is a fixed 330 minutes ahead (architecture.md 2.6)
const DAY_MIN = 1440;
const pad2 = (n: number) => String(n).padStart(2, "0");
const clockMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

/** Minute of the India day, 0 to 1439, seconds dropped. */
export const nudgeIstMinute = (at: IsoTime): number => (((Math.floor(Date.parse(at) / 60_000) + IST_MIN) % DAY_MIN) + DAY_MIN) % DAY_MIN;

export const nudgeIstTime = (day: IstDay, minute: number): IsoTime => `${day}T${pad2(Math.floor(minute / 60))}:${pad2(minute % 60)}:00+05:30`;

function openAt(h: NudgeHours, m: number): boolean {
  if (!h.open || !h.active) return false;
  if (!h.opensAt || !h.closesAt) return true;
  const from = clockMin(h.opensAt), to = clockMin(h.closesAt);
  if (from === to) return true;
  return from < to ? m >= from && m < to : m >= from || m < to;
}

export function nudgeSlots(now: IsoTime, hours: NudgeHours, params: NudgeParams): NudgeSlot[] {
  const m = nudgeIstMinute(now);
  if (!openAt(hours, m)) return [];
  const day = istDayOf(now);
  const out: NudgeSlot[] = [];
  const step = params.slotMinutes;
  for (let s = Math.ceil((m + params.minLeadMinutes) / step) * step; s <= m + params.reachMinutes; s += step) {
    if (s + step <= DAY_MIN && openAt(hours, s) && openAt(hours, s + step - 1)) out.push({ from: nudgeIstTime(day, s), to: nudgeIstTime(day, s + step) });
  }
  return out;
}
