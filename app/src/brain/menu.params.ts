// 11-S01: every number the menu check uses, with a version (architecture.md 2.5). Type written by hand.
import { PARAMS_VERSION, type Params } from "./params";

export type MenuParams = Params & Readonly<{
  windowDays: number;
  minPlates: number;
  popularShare: number;
  priorWeight: number;
  minSideDays: number;
  noticeChange: number;
  maxPriceStepShare: number;
  priceRoundPaise: number;
  goodScore: number;
  commentModelMargin: number;
  commentMinWordLetters: number;
  commentStopWords: readonly string[];
}>;

export const MENU_PARAMS: MenuParams = Object.freeze({
  version: "menu_check@1",
  windowDays: 28,            // four full weeks: every weekday counts the same
  minPlates: 20,             // fewer plates than this in the window is too few to judge a dish
  popularShare: 0.7,         // a dish at 70% of the average plate share or more counts as popular
  priorWeight: 10,           // a new dish's food score leans on 10 made-up average ratings
  minSideDays: 7,            // each side of a price change needs 7 open days
  noticeChange: 0.15,        // a change under 15% is not worth a line
  maxPriceStepShare: 0.1,    // a suggested price never moves more than 10% at once; only ever suggested
  priceRoundPaise: 500,      // a suggested price is rounded to Rs 5
  goodScore: 4.0,            // a food score of 4.0 out of 5 or more is good
  commentModelMargin: 0.1,   // a model must beat the keyword rule by 10 points to be used
  commentMinWordLetters: 3,  // a comment word shorter than 3 letters is not matched to a dish
  commentStopWords: Object.freeze(["veg", "and", "the", "with", "special", "combo"]), // words in many dish names
});

type Rule = [keyof MenuParams, "count" | "share"];
const RULES: readonly Rule[] = [
  ["windowDays", "count"], ["minPlates", "count"], ["popularShare", "share"], ["priorWeight", "count"],
  ["minSideDays", "count"], ["noticeChange", "share"], ["maxPriceStepShare", "share"], ["priceRoundPaise", "count"],
  ["goodScore", "count"], ["commentModelMargin", "share"], ["commentMinWordLetters", "count"],
];

/** The first problem with a copy of the menu numbers: the version first, then each number in the order of the type. */
export function menuParamsCheck(p: Partial<MenuParams>): { ok: true } | { ok: false; why: string } {
  if (!p.version) return { ok: false, why: "missing: version" };
  if (!PARAMS_VERSION.test(p.version)) return { ok: false, why: "bad version" };
  for (const [key, kind] of RULES) {
    const n = p[key] as unknown;
    const fine = typeof n === "number" && Number.isFinite(n) && n > 0 && (kind === "count" || n <= 1);
    if (!fine) return { ok: false, why: kind === "share" ? `${key} must be above 0 and at most 1` : `${key} must be above 0` };
  }
  if (!Array.isArray(p.commentStopWords) || !p.commentStopWords.every((w) => typeof w === "string" && w.length > 0))
    return { ok: false, why: "commentStopWords must be a list of words" };
  return { ok: true };
}
