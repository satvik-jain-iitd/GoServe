// 7-S01: every tunable number of the nudge, in one versioned object (architecture.md 2.5).
// Version 1 gives no money: a reward needs the owner's yes.
import { PARAMS_VERSION, type Params } from "./params";

export type NudgeParams = Params & Readonly<{
  slotMinutes: number; reachMinutes: number; minLeadMinutes: number; placeGraceMinutes: number; slotCap: number;
  maxPerDay: number; rewardPaise: number; freshMinutes: number; defaultPrepMinutes: number; leftAfterMinutes: number;
}>;

export const NUDGE_PARAMS: NudgeParams = Object.freeze({
  version: "nudge@1",
  slotMinutes: 30,        // a later slot is 30 minutes long
  reachMinutes: 90,
  minLeadMinutes: 45,
  placeGraceMinutes: 15,
  slotCap: 8,
  maxPerDay: 1,           // nudges a customer may see in one day
  rewardPaise: 0,         // no money in version 1
  freshMinutes: 5,
  defaultPrepMinutes: 15, // web prep_default_min
  leftAfterMinutes: 30,
});

const isWhole = (n: number) => Number.isInteger(n);

/** Plain reasons, one per failed check; [] when all are fine. */
export function nudgeParamsProblems(p: NudgeParams): string[] {
  const out: string[] = [];
  if (!PARAMS_VERSION.test(p.version)) out.push("version must look like nudge@1");
  if (![15, 30, 60].includes(p.slotMinutes)) out.push("slotMinutes must be 15, 30 or 60");
  if (p.minLeadMinutes > p.reachMinutes) out.push("minLeadMinutes cannot be above reachMinutes");
  if (!(p.placeGraceMinutes < p.minLeadMinutes)) out.push("placeGraceMinutes must be below minLeadMinutes");
  if (!(isWhole(p.slotCap) && p.slotCap > 0)) out.push("slotCap must be a whole number above 0");
  if (!(isWhole(p.maxPerDay) && p.maxPerDay >= 0)) out.push("maxPerDay must be a whole number, 0 or more");
  if (p.rewardPaise !== 0) out.push("a reward needs the owner's yes");
  return out;
}
