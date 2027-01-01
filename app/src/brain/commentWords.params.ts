// A5-S20: the words that point a typed comment to each rating tag, with a version. Same shape as reason_words@1 (A2-S25).
// Each word is already in the sorter's normal form (reasonNormal). A change of any word is a new version number.
// Do not tune these to the golden set here; that is A5-S21.
import type { Params } from "./params";
import type { RatingTagCode } from "./ratingTags";

export type CommentWordsParams = Params & Readonly<{ words: Readonly<Partial<Record<RatingTagCode, readonly string[]>>> }>;

const w = (...words: string[]): readonly string[] => Object.freeze(words);

export const COMMENT_WORDS_PARAMS: CommentWordsParams = Object.freeze({
  version: "comment_words@1",
  words: Object.freeze({
    missing_item: w("missing", "not there", "nahi mila", "nahi tha"),
    wrong_item: w("wrong dish", "wrong order", "galat"),
    spilled: w("spilled", "leaked", "leak", "gir gaya"),
    cold: w("cold", "thanda", "thandi"),
    taste: w("salty", "tasteless", "bland", "namak", "swad nahi"),
    small_portion: w("too little", "less quantity", "kam tha", "quantity kam"),
    late: w("late", "der", "delay"),
    rude: w("rude", "badtameez"),
    ignored_note: w("did not follow", "note nahi"),
    hard_to_reach: w("not reachable", "call nahi"),
  }),
});
