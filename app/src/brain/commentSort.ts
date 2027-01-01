// A5-S06: the rule that sorts a free comment into rating tags. Pattern of A2-S07 sortReasonWords, but many tags may hit:
// a comment can name two problems. Whole words only, so "late" is not found in "chocolate". No word sits in the code.
// ponytail: no "not" handling ("not cold" hits cold); the golden set shows the gap, a model or comment_words@2 fixes it.
import type { CommentWordsParams } from "./commentWords.params";
import { RATING_TAGS, type RatingTagCode } from "./ratingTags";
import { reasonNormal } from "./reasonWords";

export type CommentSeen = { comment: string };
export type CommentChose = { foodTags: RatingTagCode[]; riderTags: RatingTagCode[]; status: "sorted" | "unknown" };

export function sortComment(seen: CommentSeen, params: CommentWordsParams): { chose: CommentChose; ruleVersion: string } {
  const n = ` ${reasonNormal(seen.comment)} `;
  const hits = (tags: typeof RATING_TAGS.food) =>
    tags.filter((t) => (params.words[t.code] ?? []).some((w) => n.includes(` ${w} `))).map((t) => t.code);
  const foodTags = hits(RATING_TAGS.food), riderTags = hits(RATING_TAGS.rider);
  return { chose: { foodTags, riderTags, status: foodTags.length || riderTags.length ? "sorted" : "unknown" }, ruleVersion: params.version };
}
