// A5-S03: check a tag pick before it is saved. An empty list is always fine (clearing). Then: the score must be at or
// below the ask line, every tag must be on its own row, doubles are kept once, and no more than maxTags.
import type { RatingAskParams } from "./rating.params";
import { isRatingTag, type RatingField, type RatingTagCode } from "./ratingTags";

export type RatingPickError = "score_too_high" | "wrong_row" | "too_many";

export function checkTagPick(
  field: RatingField, tags: readonly string[], score: number | null, params: RatingAskParams,
): { ok: true; tags: RatingTagCode[] } | { ok: false; error: RatingPickError } {
  if (tags.length === 0) return { ok: true, tags: [] };
  if (score == null || score > params.askTagsAtOrBelow) return { ok: false, error: "score_too_high" };
  if (!tags.every((t) => isRatingTag(field, t))) return { ok: false, error: "wrong_row" };
  const once = [...new Set(tags)] as RatingTagCode[];
  if (once.length > params.maxTags) return { ok: false, error: "too_many" };
  return { ok: true, tags: once };
}
