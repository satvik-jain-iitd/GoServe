import { test } from "node:test";
import assert from "node:assert/strict";
import { COMMENT_WORDS_PARAMS } from "./commentWords.params";
import { sortComment } from "./commentSort";

const chose = (comment: string) => sortComment({ comment }, COMMENT_WORDS_PARAMS).chose;

test("roti was missing", () => {
  assert.deepEqual(chose("roti was missing"), { foodTags: ["missing_item"], riderTags: [], status: "sorted" });
});

test("Hinglish works", () => {
  assert.deepEqual(chose("khana thanda tha").foodTags, ["cold"]);
});

test("one comment, two rows", () => {
  const c = chose("dal spilled and rider came very late");
  assert.deepEqual([c.foodTags, c.riderTags], [["spilled"], ["late"]]);
});

test("no hit is unknown", () => {
  assert.deepEqual(chose("ok"), { foodTags: [], riderTags: [], status: "unknown" });
});

test("the version comes from params", () => {
  assert.equal(sortComment({ comment: "ok" }, COMMENT_WORDS_PARAMS).ruleVersion, "comment_words@1");
  const r = sortComment({ comment: "khana thanda tha" }, { version: "comment_words@0", words: { cold: ["ice"] } });
  assert.equal(r.chose.status, "unknown");
  assert.equal(r.ruleVersion, "comment_words@0");
});

test("late is not in chocolate", () => {
  assert.deepEqual(chose("chocolate was cold").riderTags, []);
  assert.deepEqual(chose("Chocolate was COLD!").foodTags, ["cold"]);
});
