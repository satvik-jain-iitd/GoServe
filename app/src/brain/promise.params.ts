// 3-S01: every number of the promise rules, in one versioned object (architecture.md 2.5).
// Web origin/main d7bd1305: fixedMin is params on_time_promise.promise_min 45 (20261028030000_on_time_promise.sql:4-6);
// speedMPerMin, detour and bufferMin are eta_rules (20261108130000_live_eta.sql:10-12; 333.33 since 20261119150000_one_rider_speed.sql, rounded down here).
// The customer only ever sees minutes: never a clock time, never km.
import type { Params } from "./params";
import type { IsoTime } from "./time";

export type PromiseParams = Params & Readonly<{
  fixedMin: number; percentile: number; minOrders: number; lookbackDays: number; roundTo: number; floorMin: number; capMin: number;
  bufferMin: number; speedMPerMin: number; detour: number; riderWaitMin: number; stretchMinStraightM: number; stretchLow: number; stretchHigh: number;
}>;

export const PROMISE_PARAMS: PromiseParams = Object.freeze({
  version: "promise@1",
  fixedMin: 45,            // web promise_min
  percentile: 80,          // the share of past orders that came inside the promise
  minOrders: 20,           // fewer past orders than this: use fixedMin
  lookbackDays: 14,
  roundTo: 5,              // minutes, always rounded up
  floorMin: 25,
  capMin: 60,
  bufferMin: 10,           // web eta_rules buffer
  speedMPerMin: 333,       // web eta_rules 333.33, rounded down
  detour: 1.3,             // web eta_rules: road is 1.3 times the straight line
  riderWaitMin: 5,
  stretchMinStraightM: 500,
  stretchLow: 1.0,
  stretchHigh: 2.5,
});

/** What a promise rule chose. The same field names as the F2-S18 server line's chose. */
export type PromiseChose = { promisedMin: number; promisedAt: IsoTime };
/** The one past-order shape every promise file reads. No personal field. */
export type PromiseOrder = { orderId: string; kitchenId: string; placedAt: IsoTime; deliveredAt: IsoTime | null; status: string };

/** "<rule>@<n>", where n is the number of the params version. */
export function promiseRuleVersion(rule: string, params: PromiseParams): string {
  return `${rule}@${params.version.split("@")[1]}`;
}

/** null when every number is good, else the first bad field's name. */
export function promiseParamsCheck(p: PromiseParams): string | null {
  if (!(p.percentile >= 1 && p.percentile <= 99)) return "percentile";
  for (const k of ["roundTo", "minOrders", "lookbackDays", "speedMPerMin"] as const) if (!(p[k] > 0)) return k;
  if (!(p.floorMin <= p.capMin)) return "floorMin";
  if (!(p.stretchLow < p.stretchHigh)) return "stretchLow";
  if (!(p.detour >= 1)) return "detour";
  return null;
}

/** Up to the next roundTo, then no lower than floorMin and no higher than capMin. */
export function promiseRound(min: number, params: PromiseParams): number {
  const up = Math.ceil(min / params.roundTo) * params.roundTo;
  return Math.min(params.capMin, Math.max(params.floorMin, up));
}
