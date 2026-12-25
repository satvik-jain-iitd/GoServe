// A2-S14: the shadow seat for a text model that sorts stop words. The rule (A2-S07) always answers;
// the adviser only watches (F4-S02 shadowOf). No new DecisionKind: the shadow rides on StopLine (A2-S08).
import type { Adviser, ShadowSlot } from "./adviser";
import { shadowOf } from "./shadow";
import { stopCodeFits } from "./stopReason";
import { sortReasonWords, type ReasonChose, type ReasonSeen } from "./reasonWords";
import type { ReasonWordsParams } from "./reasonWords.params";

export type ReasonAdvice = { code: string; confidence?: number };
/** Callers pass maxMs and minConfidence from SHADOW_PARAMS; brain reads no timer, so clock and sleep come in. */
export type ReasonShadowOpts = { adviser: Adviser<ReasonSeen, ReasonAdvice>; maxMs: number; minConfidence: number; clock: () => number; sleep: (ms: number) => Promise<void> };

export async function sortReasonShadow(
  seen: ReasonSeen, params: ReasonWordsParams, o?: ReasonShadowOpts,
): Promise<{ chose: ReasonChose; ruleVersion: string; shadow?: ShadowSlot<ReasonAdvice> }> {
  const rule = sortReasonWords(seen, params);
  if (!o) return rule;
  // shadowOf keeps the adviser's fields only on ok or low_confidence, so a bad code is never kept.
  const shadow = await shadowOf(seen, o.adviser, {
    maxMs: o.maxMs, minConfidence: o.minConfidence, clock: o.clock, sleep: o.sleep,
    valid: (c) => c.code === "unknown" || stopCodeFits(c.code, seen.actor), personalKeys: [],
  });
  return { ...rule, shadow };
}
