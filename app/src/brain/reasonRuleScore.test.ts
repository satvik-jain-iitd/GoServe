// A2-S13: the keyword rule's own score on golden set v0. Easy rows are gated; hard rows are printed, not gated.
import { test } from "node:test";
import assert from "node:assert/strict";
import { STOP_REASON_GOLDEN } from "./golden/stopReason.golden";
import { scoreReasonSorter } from "./reasonScore";
import { sortReasonWords } from "./reasonWords";
import { REASON_WORDS_PARAMS } from "./reasonWords.params";

const run = () => scoreReasonSorter(STOP_REASON_GOLDEN, (r) => sortReasonWords({ words: r.words, actor: r.actor }, REASON_WORDS_PARAMS).chose.code);

test("the rule is rarely wrong on golden v0", async () => {
  const s = await run();
  assert.ok(s?.notHard && s.notHard.wrong <= 0.05, JSON.stringify(s?.notHard));
});

test("the rule is right on 8 of 10 easy rows", async () => {
  const s = await run();
  assert.ok(s?.notHard && s.notHard.right >= 0.8, JSON.stringify(s?.notHard));
});

test("the score is printed with its version", async (t) => {
  const s = await run();
  const out = { ruleVersion: REASON_WORDS_PARAMS.version, ...s };
  t.diagnostic(JSON.stringify(out));
  assert.equal(out.ruleVersion, "reason_words@1");
  assert.ok(out.all && out.byScript);
});
