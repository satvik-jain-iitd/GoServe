// A5-S10: the comment sorter seat. The rule (A5-S06) always gives the saved tags; a model only watches (F4-S02 shadowOf).
// The adviser gets the comment with every digit taken out (A2-S28), so no phone number leaves. The rule sorts the full text.
// No new DecisionKind: the comment sorter is not an order decision; its shadow rides on the answer, like A2-S14.
import type { Adviser, ShadowSlot } from "./adviser";
import { sortComment, type CommentChose, type CommentSeen } from "./commentSort";
import type { CommentWordsParams } from "./commentWords.params";
import { isRatingTag } from "./ratingTags";
import { scrubReasonWords } from "./reasonScrub";
import { shadowOf } from "./shadow";

export type CommentAdvice = { foodTags: string[]; riderTags: string[]; confidence?: number };
/** Callers pass maxMs from COMMENT_SORTER_CARD.max_latency_ms and minConfidence from SHADOW_PARAMS. */
export type CommentShadowOpts = { adviser: Adviser<CommentSeen, CommentAdvice>; maxMs: number; minConfidence: number; clock: () => number; sleep: (ms: number) => Promise<void> };

export async function sortCommentShadow(
  seen: CommentSeen, params: CommentWordsParams, o?: CommentShadowOpts,
): Promise<{ chose: CommentChose; ruleVersion: string; shadow?: ShadowSlot<CommentAdvice> }> {
  const rule = sortComment(seen, params);
  if (!o) return rule;
  const shadow = await shadowOf({ comment: scrubReasonWords(seen.comment) }, o.adviser, {
    maxMs: o.maxMs, minConfidence: o.minConfidence, clock: o.clock, sleep: o.sleep,
    valid: (a) => a.foodTags.every((t) => isRatingTag("food", t)) && a.riderTags.every((t) => isRatingTag("rider", t)),
    personalKeys: [],
  });
  return { ...rule, shadow };
}
