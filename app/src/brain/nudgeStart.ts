// 7-S07: when a later order goes to the kitchen and to the rider. Count back from the slot start: the ride, then the prep.
// A start already past begins now (late_start). No prep for the kitchen uses the params default (web dispatch_rules
// prep_default_min 15, 0032_dispatch_batch.sql:10, d7bd1305); a trusted per-kitchen median comes from epic 2 later.
import type { NudgeParams } from "./nudge.params";
import { nudgeIstMinute, nudgeIstTime } from "./nudgeSlots";
import { istDayOf, type IsoTime } from "./time";

export type NudgeStartFlag = "late_start" | "default_prep";
/** India offset form, whole minutes. */
export type NudgeStart = { cookFrom: IsoTime; riderFrom: IsoTime; flags: NudgeStartFlag[] };

export function nudgeStart(slotFrom: IsoTime, now: IsoTime, prepMin: number | null, rideMin: number, params: NudgeParams): NudgeStart {
  const flags: NudgeStartFlag[] = [];
  const prep = prepMin ?? params.defaultPrepMinutes;
  if (prepMin == null) flags.push("default_prep");
  const nowMin = nudgeIstMinute(now);
  let rider = nudgeIstMinute(slotFrom) - rideMin;
  let cook = rider - prep;
  if (cook < nowMin) {
    cook = nowMin;
    rider = cook + prep;
    flags.push("late_start");
  }
  const day = istDayOf(slotFrom);
  return { cookFrom: nudgeIstTime(day, cook), riderFrom: nudgeIstTime(day, rider), flags };
}
