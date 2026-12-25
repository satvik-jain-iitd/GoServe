// A5-S05: one kitchen's week of tags. Counts come from countedTags, so a stale tag at a high score is not counted,
// and a rider tag never counts against the kitchen. No share under minRatedForShare (Uber Eats shows no average under 10).
import type { RatingAskParams, RatingWeekParams } from "./rating.params";
import { countedTags, ratingLabelOf, type RatingFacts, type RatingLabel } from "./ratingLabel";
import { RATING_TAGS, type RatingTagCode } from "./ratingTags";

/** One delivered order; all null and [] when it has no rating. */
export type RatingWeekRow = RatingFacts & { orderId: string };
export type RatingWeek = {
  delivered: number; rated: number; ratedShare: number | null;
  tagCounts: Partial<Record<RatingTagCode, number>>; riderTagCounts: Partial<Record<RatingTagCode, number>>; topTag: RatingTagCode | null;
  labels: Record<RatingLabel, number>; rightShare: number | null; tooFew: boolean; versions: string[];
};

const r2 = (x: number) => Math.round(x * 100) / 100;

export function ratingWeekOf(rows: readonly RatingWeekRow[], ask: RatingAskParams, week: RatingWeekParams): RatingWeek {
  const labels: Record<RatingLabel, number> = { right: 0, pack_problem: 0, food_problem: 0, rider_problem: 0, low_no_reason: 0, unknown: 0 };
  const tagCounts: Partial<Record<RatingTagCode, number>> = {}, riderTagCounts: Partial<Record<RatingTagCode, number>> = {};
  let rated = 0;
  for (const row of rows) {
    if (row.foodScore != null || row.riderScore != null) rated++;
    labels[ratingLabelOf(row, ask)]++;
    const { food, rider } = countedTags(row, ask);
    for (const t of food) tagCounts[t] = (tagCounts[t] ?? 0) + 1;
    for (const t of rider) riderTagCounts[t] = (riderTagCounts[t] ?? 0) + 1;
  }
  let topTag: RatingTagCode | null = null;
  for (const { code } of RATING_TAGS.food) if ((tagCounts[code] ?? 0) > (topTag ? tagCounts[topTag] ?? 0 : 0)) topTag = code;
  const tooFew = rated < week.minRatedForShare;
  return {
    delivered: rows.length, rated, ratedShare: rows.length ? r2(rated / rows.length) : null,
    tagCounts, riderTagCounts, topTag, labels,
    rightShare: tooFew ? null : r2(labels.right / rated), tooFew, versions: [ask.version, week.version],
  };
}
