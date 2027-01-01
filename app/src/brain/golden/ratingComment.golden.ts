// golden v0, 11 Dec 2026, made up, A5-S07. Written by hand before the comment rule (A5-S20) exists.
// Never change a row to fit the rule. Pilot rows come later with source 'pilot'.
import type { RatingTagCode } from "../ratingTags";

export type CommentScript = "en" | "hi-Latn" | "hi-Deva";
export type CommentGoldenRow = { comment: string; foodTags: RatingTagCode[]; riderTags: RatingTagCode[]; script: CommentScript; source: "made-up" | "pilot" };

const row = (comment: string, foodTags: RatingTagCode[], riderTags: RatingTagCode[], script: CommentScript = "en"): CommentGoldenRow =>
  ({ comment, foodTags, riderTags, script, source: "made-up" });

export const RATING_COMMENT_GOLDEN: readonly CommentGoldenRow[] = Object.freeze([
  // English, one tag
  row("The raita was not in the bag", ["missing_item"], []),
  row("Got paneer instead of the dal I ordered", ["wrong_item"], []),
  row("Curry leaked all over the box", ["spilled"], []),
  row("Rotis were cold and hard", ["cold"], []),
  row("Too salty, could not eat it", ["taste"], []),
  row("Very small portion for the price", ["small_portion"], []),
  row("Delivery took forever", [], ["late"]),
  row("Delivery guy was very rude to me", [], ["rude"]),
  row("I asked him not to ring the bell, he rang it three times", [], ["ignored_note"]),
  row("Rider never called, I had to go down and search", [], ["hard_to_reach"]),
  // English, two or more tags
  row("Rider was late so the food got cold", ["cold"], ["late"]),
  row("One sabzi missing and the other one was the wrong dish", ["missing_item", "wrong_item"], []),
  row("Dal spilled and the rider was rude about it", ["spilled"], ["rude"]),
  row("Tasted stale and the box was half empty", ["taste", "small_portion"], []),
  row("He left it at the wrong gate even after my note, and did not pick up my call", [], ["ignored_note", "hard_to_reach"]),
  row("Wrong order and it came an hour late", ["wrong_item"], ["late"]),
  row("Gravy all over the bag, rice was cold", ["spilled", "cold"], []),
  row("Sweet dish not sent, and quantity of rice was too less", ["missing_item", "small_portion"], []),
  // English, no tag (hard rows on purpose)
  row("Not cold at all, loved it", [], []),
  row("Great food, on time, thank you", [], []),
  row("Rider was polite and quick", [], []),
  row("Nothing missing this time, all good", [], []),
  row("Will order again", [], []),
  // English, other
  row("The bag smelled of smoke", ["other"], []),
  row("Rider asked me for a tip", [], ["other"]),
  // Hinglish
  row("roti nahi mila", ["missing_item"], [], "hi-Latn"),
  row("khana bilkul thanda tha", ["cold"], [], "hi-Latn"),
  row("dal mein namak bahut zyada tha", ["taste"], [], "hi-Latn"),
  row("delivery wala bahut late aaya", [], ["late"], "hi-Latn"),
  row("bhaiya ne phone hi nahi uthaya", [], ["hard_to_reach"], "hi-Latn"),
  row("sabzi galat aayi, maine chole manga tha", ["wrong_item"], [], "hi-Latn"),
  row("rider ne badtameezi se baat ki", [], ["rude"], "hi-Latn"),
  row("note mein likha tha gate pe chhodna, phir bhi upar aa gaya", [], ["ignored_note"], "hi-Latn"),
  row("bahut accha tha, maza aa gaya", [], [], "hi-Latn"),
  row("quantity bahut kam thi aur dabba leak ho raha tha", ["small_portion", "spilled"], [], "hi-Latn"),
  // Hindi in Devanagari
  row("खाना ठंडा था और देर से आया", ["cold"], ["late"], "hi-Deva"),
  row("एक रोटी कम थी", ["missing_item"], [], "hi-Deva"),
  row("स्वाद अच्छा नहीं था", ["taste"], [], "hi-Deva"),
  row("सब ठीक था, धन्यवाद", [], [], "hi-Deva"),
  row("दाल गिर गई थी पूरे बैग में", ["spilled"], [], "hi-Deva"),
]);
