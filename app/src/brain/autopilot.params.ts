// 10-S01: every tunable number of the kitchen autopilot, in one versioned object (architecture.md 2.5).
// One object for the whole epic, on purpose: the owner tunes one card. Each rule names itself in its ruleVersion.
import type { Params } from "./params";

export type AutopilotParams = Params & Readonly<{
  safetyShare: number;
  coverDays: number;
  vendorWindowDays: number;
  priceJumpShare: number;
  countTopN: number;
  countMaxAgeDays: number;
  ordersPerStaffHour: number;
  minCrew: number;
  historyDays: number;
  countWindowDays: number;
  priceBuysBack: number;
  priceMinBuys: number;
}>;

export const AUTOPILOT_PARAMS: AutopilotParams = Object.freeze({
  version: "autopilot@1",
  safetyShare: 0.2, // buy 20% more than planned use
  coverDays: 2,
  vendorWindowDays: 30,
  priceJumpShare: 0.15,
  countTopN: 10,
  countMaxAgeDays: 2,
  ordersPerStaffHour: 8,
  minCrew: 2,
  historyDays: 7,
  countWindowDays: 14,
  priceBuysBack: 4,
  priceMinBuys: 2,
});

const AUTOPILOT_WHOLE = ["coverDays", "vendorWindowDays", "countTopN", "countMaxAgeDays", "ordersPerStaffHour", "historyDays", "countWindowDays", "priceBuysBack", "priceMinBuys"] as const;

/** null means fine; else the first problem in plain words. */
export function autopilotParamsCheck(p: AutopilotParams): string | null {
  if (!p.version) return "version missing";
  for (const k of ["safetyShare", "priceJumpShare"] as const) if (!(p[k] >= 0 && p[k] <= 1)) return `${k} must be 0 to 1`;
  if (!(Number.isInteger(p.minCrew) && p.minCrew >= 1)) return "minCrew must be 1 or more";
  for (const k of AUTOPILOT_WHOLE) if (!(Number.isInteger(p[k]) && p[k] >= 1)) return `${k} must be a whole number, 1 or more`;
  return null;
}
