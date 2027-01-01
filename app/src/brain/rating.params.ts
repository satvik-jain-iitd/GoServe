// A5-S19: the numbers of the rating ask, in one versioned file (architecture.md 2.5).
import type { Params } from "./params";

export type RatingAskParams = Params & Readonly<{ askTagsAtOrBelow: number; maxTags: number }>;

export const RATING_ASK_PARAMS: RatingAskParams = Object.freeze({
  version: "rating_ask@1",
  askTagsAtOrBelow: 3, // 3 stars or fewer opens the tags
  maxTags: 3,          // a person picks 3 tags at most
});

export type RatingWeekParams = Params & Readonly<{ minRatedForShare: number }>;

export const RATING_WEEK_PARAMS: RatingWeekParams = Object.freeze({
  version: "rating_week@1",
  minRatedForShare: 10, // fewer rated orders than this: no share is shown
});
