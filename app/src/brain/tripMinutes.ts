// A4-S06: trip minutes from real trips, job given to delivered: the median when there are enough trips, else the default.
// Same shape as web kitchen_prep_seconds (0032_dispatch_batch.sql:54-72, d7bd1305): enough rows, else a default.
import type { RosterParams } from "./roster.params";
import { median } from "./stats";
import { isIsoTime, minutesBetween, type IsoTime } from "./time";

export function tripMinutesOf(
  trips: readonly { givenAt: IsoTime | null; deliveredAt: IsoTime | null }[],
  params: RosterParams,
): { tripMin: number; basis: "measured" | "too few trips"; used: number } {
  const mins: number[] = [];
  for (const t of trips) {
    if (!isIsoTime(t.givenAt) || !isIsoTime(t.deliveredAt)) continue;
    const m = minutesBetween(t.givenAt, t.deliveredAt);
    if (m >= params.tripMinLo && m <= params.tripMinHi) mins.push(m);
  }
  if (mins.length < params.minTrips) return { tripMin: params.tripMin, basis: "too few trips", used: mins.length };
  return { tripMin: median(mins) as number, basis: "measured", used: mins.length };
}
