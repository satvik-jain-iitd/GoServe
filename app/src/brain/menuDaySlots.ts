// 11-S26: one open slot per India day from the kitchen's daily hours. Hours may run past midnight (as isOpenNow in api-client live.ts).
import { addDays, istDayOf, type IsoTime } from "./time";

type Span = { from: IsoTime; to: IsoTime };
const HM = /^([01]\d|2[0-3]):[0-5]\d/;

/** Each day's slot, cut to [from, to). Null when the hours are missing or not a clock time, never a guess. */
export function menuDaySlotsOf(q: { from: IsoTime; to: IsoTime; opensAt: string | null; closesAt: string | null }): Span[] | null {
  if (!q.opensAt || !q.closesAt || !HM.test(q.opensAt) || !HM.test(q.closesAt)) return null;
  const opens = q.opensAt.slice(0, 5), closes = q.closesAt.slice(0, 5);
  const start = Date.parse(q.from), end = Date.parse(q.to);
  const last = istDayOf(q.to);
  const slots: Span[] = [];
  // The day before the window too: its night slot may run into the window's first hours.
  for (let day = addDays(istDayOf(q.from), -1); day <= last; day = addDays(day, 1)) {
    const closeDay = closes > opens ? day : addDays(day, 1);
    const s = `${day}T${opens}:00+05:30`, e = `${closeDay}T${closes}:00+05:30`;
    const a = Date.parse(s) < start ? q.from : s;
    const b = Date.parse(e) > end ? q.to : e;
    if (Date.parse(a) < Date.parse(b)) slots.push({ from: a, to: b });
  }
  return slots;
}
