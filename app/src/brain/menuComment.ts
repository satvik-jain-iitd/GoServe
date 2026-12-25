// 11-S13: the keyword rule. Which dish of the order a comment names, and which food problem (A5 tags-v1).
// Digits are removed before anything is read, so a phone number never reaches an answer or a diary line.
import { sortComment } from "./commentSort";
import { COMMENT_WORDS_PARAMS } from "./commentWords.params";
import type { Decision } from "./diary";
import type { MenuParams } from "./menu.params";
import type { IsoTime } from "./time";

export type MenuCommentSeen = { now: IsoTime; orderId: string; comment: string; dishes: { id: string; name: string }[] };
/** tag is an A5 tags-v1 food code, or "none". */
export type MenuCommentChose = { dishId: string | null; tag: string };
export type MenuCommentCase = { id: string; comment: string; dishes: { id: string; name: string }[]; wantDishId: string | null; wantTag: string; hinglish: boolean; madeUp: true };

/** Lower case, every digit removed. */
export const menuCommentClean = (comment: string): string => comment.toLowerCase().replace(/[0-9]/g, "");

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);

export function menuCommentRead(seen: MenuCommentSeen, params: MenuParams): Decision<MenuCommentChose> {
  const cleaned = menuCommentClean(seen.comment);
  const said = new Set(wordsOf(cleaned));
  const hits = seen.dishes.map((d) => wordsOf(d.name)
    .filter((w) => w.length >= params.commentMinWordLetters && !params.commentStopWords.includes(w) && said.has(w)).length);
  const best = Math.max(0, ...hits);
  const dishId = best >= 1 && hits.filter((h) => h === best).length === 1 ? seen.dishes[hits.indexOf(best)].id : null;
  const tag = sortComment({ comment: cleaned }, COMMENT_WORDS_PARAMS).chose.foodTags[0] ?? "none";
  return { chose: { dishId, tag }, ruleVersion: params.version };
}

const share = (right: number, of: number) => (of ? Math.round((right / of) * 100) / 100 : 0);

/** 11-S21: right / cases, 2 places. A tag off the list or no answer is wrong. misses: ids with a wrong tag, in case order. */
export function menuCommentScore(cases: readonly MenuCommentCase[], answers: Record<string, MenuCommentChose | null>, tagList: readonly string[]): { tagScore: number; dishScore: number; misses: string[] } {
  const tagRight = (c: MenuCommentCase) => { const a = answers[c.id]; return !!a && tagList.includes(a.tag) && a.tag === c.wantTag; };
  const dishRight = (c: MenuCommentCase) => { const a = answers[c.id]; return !!a && a.dishId === c.wantDishId; };
  return {
    tagScore: share(cases.filter(tagRight).length, cases.length),
    dishScore: share(cases.filter(dishRight).length, cases.length),
    misses: cases.filter((c) => !tagRight(c)).map((c) => c.id),
  };
}
