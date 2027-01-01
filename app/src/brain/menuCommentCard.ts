// 11-S15: the five numbers of the comment reader seat (F4-S07 shape). No model is picked yet.
// min_quality_score is the tag score on menu_comment_golden@1; a model must also beat the keyword rule by commentModelMargin.
import { adviserCardCheck, type AdviserCard } from "./adviserCard";

export const MENU_COMMENT_CARD: Readonly<AdviserCard> = Object.freeze({
  adviser: "menu-comment-local@1",
  expected_output_format: "{ dishId: string | null, tag: string }",
  max_latency_ms: 5000,
  min_quality_score: 0.8,
  cost_cap_per_call: 0, // a local model of 1B or less
  deterministic_fallback: "menuCommentRead, the keyword rule of 11-S13",
});

/** F4's check first; then this seat takes a local model only. */
export function menuCommentCardCheck(card: Partial<AdviserCard>): { ok: true } | { ok: false; why: string } {
  const f4 = adviserCardCheck(card);
  if (!f4.ok) return f4;
  return card.cost_cap_per_call! > 0 ? { ok: false, why: "local model only for this seat" } : { ok: true };
}
