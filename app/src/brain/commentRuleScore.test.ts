import { test } from "node:test";
import assert from "node:assert/strict";
import { COMMENT_SORTER_CARD } from "./commentCard";
import { scoreTagGuess, sumTagScores, type TagScoreSum } from "./commentScore";
import { sortComment } from "./commentSort";
import { COMMENT_WORDS_PARAMS } from "./commentWords.params";
import { RATING_COMMENT_GOLDEN } from "./golden/ratingComment.golden";

const sum = () => sumTagScores(RATING_COMMENT_GOLDEN.map((r) => scoreTagGuess(r, sortComment({ comment: r.comment }, COMMENT_WORDS_PARAMS).chose))) as TagScoreSum;

test("the rule is rarely wrong on golden v0", () => {
  assert.ok(sum().wrongShare <= COMMENT_SORTER_CARD.wrongMax, `wrongShare ${sum().wrongShare}`);
});

test("the score is printed with its version", (t) => {
  const s = sum();
  const lineText = JSON.stringify({ golden: "v0", ruleVersion: COMMENT_WORDS_PARAMS.version, ...s });
  t.diagnostic(lineText);
  assert.equal(s.n, 40);
  const parsed = JSON.parse(lineText);
  assert.deepEqual([parsed.golden, parsed.ruleVersion], ["v0", "comment_words@1"]);
  assert.equal(typeof parsed.rightShare, "number");
  assert.equal(typeof parsed.wrongShare, "number");
});
