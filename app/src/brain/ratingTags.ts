// A5-S01: the one fixed list of problem tags. Every app and report imports the codes from here; no bare code lives elsewhere.
// `blames` says who caused it (DoorDash splits tags this way), so a kitchen tag never hurts the rider.
export type RatingField = "food" | "rider";
export type RatingBlame = "pack" | "food" | "rider" | "unclear";
export type RatingTagCode = "missing_item" | "wrong_item" | "spilled" | "cold" | "taste" | "small_portion" | "late" | "rude" | "ignored_note" | "hard_to_reach" | "other";
export type RatingTag = { code: RatingTagCode; label: string; blames: RatingBlame };

const tag = (code: RatingTagCode, label: string, blames: RatingBlame): RatingTag => Object.freeze({ code, label, blames });

export const RATING_TAGS: Readonly<{ version: string; food: readonly RatingTag[]; rider: readonly RatingTag[] }> = Object.freeze({
  version: "rating_tags@1",
  food: Object.freeze([
    tag("missing_item", "Something was missing", "pack"),
    tag("wrong_item", "Wrong dish", "pack"),
    tag("spilled", "Spilled or leaked", "pack"),
    tag("cold", "Food was cold", "food"),
    tag("taste", "Did not taste right", "food"),
    tag("small_portion", "Too little food", "food"),
    tag("other", "Other", "unclear"),
  ]),
  rider: Object.freeze([
    tag("late", "Came late", "rider"),
    tag("rude", "Was rude", "rider"),
    tag("ignored_note", "Did not follow my note", "rider"),
    tag("hard_to_reach", "Could not reach me", "rider"),
    tag("other", "Other", "unclear"),
  ]),
});

export function ratingTagsOf(field: RatingField): readonly RatingTag[] {
  return RATING_TAGS[field];
}

/** Who a tag blames; null for a code not on the list. */
export function blameOf(code: string): RatingBlame | null {
  return [...RATING_TAGS.food, ...RATING_TAGS.rider].find((t) => t.code === code)?.blames ?? null;
}

export function isRatingTag(field: RatingField, code: string): code is RatingTagCode {
  return RATING_TAGS[field].some((t) => t.code === code);
}
