// F1-S07: the minutes of each stage of an order, the same clean numbers for every model.
import { minutesBetween, type IsoTime } from "./time";

/** When each step happened; a step that did not happen is null or left out. */
export type StageTimes = { placed: IsoTime; accepted?: IsoTime | null; ready?: IsoTime | null; pickedUp?: IsoTime | null; arriving?: IsoTime | null; delivered?: IsoTime | null };
export type StageMinutes = { accept: number | null; cook: number | null; shelf: number | null; ride: number | null; door: number | null; total: number | null };

/** Minutes from one step to the next; null when either is missing or the answer would be below 0. */
const span = (from?: IsoTime | null, to?: IsoTime | null): number | null => {
  if (!from || !to) return null;
  const m = minutesBetween(from, to);
  return m >= 0 ? m : null;
};

export function stageMinutes(t: StageTimes): StageMinutes {
  return {
    accept: span(t.placed, t.accepted),
    cook: span(t.accepted, t.ready),
    shelf: span(t.ready, t.pickedUp),
    ride: span(t.pickedUp, t.arriving ?? t.delivered),   // no arriving step: the ride runs to the door
    door: span(t.arriving, t.delivered),
    total: span(t.placed, t.delivered),
  };
}
