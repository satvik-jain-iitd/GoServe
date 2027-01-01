// 10-S12: gaps in a shift plan: per hour, who is on, and how many short or over the need (10-S11).
// Staff ids and counts only: no name, no phone. The 14 hour limit lives in the table (10-S16), not here.
import { slotOf, type IsoTime, type SlotKey } from "./time";

export type ShiftPlan = { staffId: string; start: IsoTime; end: IsoTime };
export type ShiftHour = { slot: SlotKey; need: number; on: string[]; short: number; over: number };

/** A staff member is on in an hour when the shift covers the whole hour. */
export function shiftGaps(shifts: readonly ShiftPlan[], needs: readonly { slot: SlotKey; staff: number }[]): { hours: ShiftHour[]; problems: string[] } {
  const problems: string[] = [];
  const good: { staffId: string; start: number; end: number }[] = [];
  for (const s of shifts) {
    const start = Date.parse(s.start);
    const end = Date.parse(s.end);
    if (!(end > start)) problems.push(`${s.staffId}: end is not after start`);
    else good.push({ staffId: s.staffId, start, end });
  }
  const hours = needs.map(({ slot, staff }) => {
    const h = slotOf(slot);
    const from = Date.parse(h.from);
    const to = Date.parse(h.to);
    const on = good.filter((s) => s.start <= from && s.end >= to).map((s) => s.staffId).sort();
    return { slot, need: staff, on, short: Math.max(0, staff - on.length), over: Math.max(0, on.length - staff) };
  });
  return { hours, problems };
}
