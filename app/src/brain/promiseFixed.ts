// 3-S02: today's fixed promise, as a pure rule. Web orders_set_promise (20261028030000_on_time_promise.sql:19-24, d7bd1305)
// sets promised_at = placed + promise_min. promisedAt is kept for the server line only; the customer sees minutes.
import { promiseRuleVersion, type PromiseChose, type PromiseParams } from "./promise.params";
import { isIsoTime, type IsoTime } from "./time";

/** now is the placed time. */
export type PromiseFixedSeen = { now: IsoTime };

export const promiseAt = (now: IsoTime, min: number): IsoTime => new Date(Date.parse(now) + min * 60_000).toISOString();

export function promiseFixed(seen: PromiseFixedSeen, params: PromiseParams): { chose: PromiseChose; ruleVersion: string } | null {
  if (!isIsoTime(seen.now)) return null;
  return { chose: { promisedMin: params.fixedMin, promisedAt: promiseAt(seen.now, params.fixedMin) }, ruleVersion: promiseRuleVersion("promise_fixed", params) };
}
