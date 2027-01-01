import { test } from "node:test";
import assert from "node:assert/strict";
import { PARAMS_VERSION } from "./params";
import { RATING_TAGS } from "./ratingTags";
import { reasonNormal } from "./reasonWords";
import { COMMENT_WORDS_PARAMS } from "./commentWords.params";

const all = () => Object.values(COMMENT_WORDS_PARAMS.words).flatMap((ws) => [...(ws ?? [])]);

test("the version is in the agreed form", () => {
  assert.equal(COMMENT_WORDS_PARAMS.version, "comment_words@1");
  assert.match(COMMENT_WORDS_PARAMS.version, PARAMS_VERSION);
  assert.ok(Object.isFrozen(COMMENT_WORDS_PARAMS) && Object.isFrozen(COMMENT_WORDS_PARAMS.words));
});

test("each tag has words", () => {
  for (const t of [...RATING_TAGS.food, ...RATING_TAGS.rider]) {
    if (t.code === "other") continue;
    assert.ok((COMMENT_WORDS_PARAMS.words[t.code]?.length ?? 0) >= 2, t.code);
  }
  assert.ok(COMMENT_WORDS_PARAMS.words.cold?.includes("thanda"));
  assert.ok(COMMENT_WORDS_PARAMS.words.late?.includes("der"));
});

test("no word under two tags", () => {
  const words = all();
  assert.equal(new Set(words).size, words.length);
});

test("every word is in normal form", () => {
  for (const w of all()) assert.equal(w, reasonNormal(w), w);
});
