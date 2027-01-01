// A5-S04: the "was it right" label for one order. A missing rating is unknown, never right (epic A5 industry row 4).
// Tags count only on their own row and at a score at or below the ask line.
// ponytail: a fixed order of sides (pack, food, rider), so a cold-and-late order counts as food; change it here if the owner says so.
import type { RatingAskParams } from "./rating.params";
import { blameOf, isRatingTag, type RatingField, type RatingTagCode } from "./ratingTags";

export type RatingLabel = "right" | "pack_problem" | "food_problem" | "rider_problem" | "low_no_reason" | "unknown";
export type RatingFacts = { foodScore: number | null; riderScore: number | null; foodTags: readonly string[]; riderTags: readonly string[] };

const low = (score: number | null, params: RatingAskParams) => score != null && score <= params.askTagsAtOrBelow;

export function countedTags(f: RatingFacts, params: RatingAskParams): { food: RatingTagCode[]; rider: RatingTagCode[] } {
  const keep = (field: RatingField, score: number | null, tags: readonly string[]) =>
    low(score, params) ? tags.filter((t): t is RatingTagCode => isRatingTag(field, t)) : [];
  return { food: keep("food", f.foodScore, f.foodTags), rider: keep("rider", f.riderScore, f.riderTags) };
}

export function ratingLabelOf(f: RatingFacts, params: RatingAskParams): RatingLabel {
  if (f.foodScore == null && f.riderScore == null) return "unknown";
  const { food, rider } = countedTags(f, params);
  const blames = new Set([...food, ...rider].map(blameOf));
  if (blames.has("pack")) return "pack_problem";
  if (blames.has("food")) return "food_problem";
  if (blames.has("rider")) return "rider_problem";
  if (low(f.foodScore, params) || low(f.riderScore, params)) return "low_no_reason";
  return "right";
}
