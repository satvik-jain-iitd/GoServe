// 3-S03: the plain learned promise: the 80th percentile of this kitchen's past door-to-door minutes, this India hour.
// Too little history falls back to the fixed promise, and the version says so ("promise_p80_fallback@n").
// seen comes from promiseP80Seen, which has already refused a bad now.
import { promiseAt } from "./promiseFixed";
import { promiseRound, promiseRuleVersion, type PromiseChose, type PromiseParams } from "./promise.params";
import type { PromiseP80Seen } from "./promiseP80Seen";
import { percentile } from "./stats";

export function promiseP80(seen: PromiseP80Seen, params: PromiseParams): { chose: PromiseChose; ruleVersion: string } {
  if (seen.pastMin.length < params.minOrders) {
    return { chose: { promisedMin: params.fixedMin, promisedAt: promiseAt(seen.now, params.fixedMin) }, ruleVersion: promiseRuleVersion("promise_p80_fallback", params) };
  }
  const promisedMin = promiseRound(percentile(seen.pastMin, params.percentile) as number, params);
  return { chose: { promisedMin, promisedAt: promiseAt(seen.now, promisedMin) }, ruleVersion: promiseRuleVersion("promise_p80", params) };
}
