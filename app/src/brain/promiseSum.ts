// 3-S04: the sum-of-parts promise: cook + rider wait + ride + buffer, rounded by promiseRound.
// The ride is straight metres x stretch / speed, as the web live range (20261201120000_eta_floor.sql:42-50, d7bd1305).
// Straight metres are worked out on the server; the drop point never enters. The cook guess (epic 2) comes in as a plain number.
import { promiseAt } from "./promiseFixed";
import { promiseRound, promiseRuleVersion, type PromiseChose, type PromiseParams } from "./promise.params";
import type { IsoTime } from "./time";

export type PromiseSumSeen = { now: IsoTime; kitchenId: string; cookGuessMin: number | null; fixedPrepMin: number; straightM: number | null; stretch: number | null };

/** The unrounded sum in minutes; null when there are no metres. */
export function promiseSumMin(seen: PromiseSumSeen, params: PromiseParams): number | null {
  if (seen.straightM == null || !(seen.straightM > 0)) return null;
  const ride = (seen.straightM * (seen.stretch ?? params.detour)) / params.speedMPerMin;
  return (seen.cookGuessMin ?? seen.fixedPrepMin) + params.riderWaitMin + ride + params.bufferMin;
}

export function promiseSum(seen: PromiseSumSeen, params: PromiseParams): { chose: PromiseChose; ruleVersion: string } {
  const sum = promiseSumMin(seen, params);
  if (sum == null) {
    return { chose: { promisedMin: params.fixedMin, promisedAt: promiseAt(seen.now, params.fixedMin) }, ruleVersion: promiseRuleVersion("promise_sum_fallback", params) };
  }
  const promisedMin = promiseRound(sum, params);
  return { chose: { promisedMin, promisedAt: promiseAt(seen.now, promisedMin) }, ruleVersion: promiseRuleVersion("promise_sum", params) };
}
