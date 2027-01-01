// A5-S02: which tags to show for a star score. Only a low score asks why (Uber Eats asks a reason only on a thumbs down,
// epic A5 industry row 1). The line comes from params.
import type { RatingAskParams } from "./rating.params";
import { ratingTagsOf, type RatingField, type RatingTag } from "./ratingTags";

export function tagsToAsk(field: RatingField, score: number | null, params: RatingAskParams): readonly RatingTag[] {
  if (score == null || score > params.askTagsAtOrBelow) return [];
  return ratingTagsOf(field);
}
