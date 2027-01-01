// Epic 2 (2-S06): what the guess saw. This record is `seen` on the diary line. Ids and numbers only, nothing personal.
import type { ReadyTimeOrder, ReadyTimeParams } from "./readyTime.params";
import { readyTimeMedian, type ReadyTimeMedian } from "./readyTimeMedian";
import { readyTimeOnStove } from "./readyTimeOnStove";
import { istHourOf, istWeekdayOf } from "./time";

export type ReadyTimeSeen = { now: string; kitchenId: string; orderId: string; hourIst: number; weekday: number; itemCount: number; lineCount: number; onStove: number; fixedPrepMin: number; median: ReadyTimeMedian };
export type ReadyTimeInput = { now: string; kitchenId: string; orderId: string; itemCount: number; lineCount: number; fixedPrepMin: number; history: ReadyTimeOrder[] };

/** null when the kitchen's fixed minutes are not a whole number from 0 to maxFixedMin (server: supabase/migrations/20261027150000_serviceability.sql:5). */
export function readyTimeSeen(input: ReadyTimeInput, params: ReadyTimeParams): ReadyTimeSeen | null {
  const { now, kitchenId, orderId, itemCount, lineCount, fixedPrepMin, history } = input;
  if (!Number.isInteger(fixedPrepMin) || fixedPrepMin < 0 || fixedPrepMin > params.maxFixedMin) return null;
  return {
    now, kitchenId, orderId, hourIst: istHourOf(now), weekday: istWeekdayOf(now), itemCount, lineCount,
    onStove: readyTimeOnStove(history, now), fixedPrepMin, median: readyTimeMedian(history, now, params),
  };
}
