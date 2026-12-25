import { test } from "node:test";
import assert from "node:assert/strict";
import { adviserCardCheck } from "./adviserCard";
import { PACK_SEAL_GOLDEN_V0 } from "./golden/packSeal.golden";
import { packSealScoreOf } from "./packSeal";
import { PACK_SEAL_CARD, packSealRuleGuess } from "./packSealCard";
import { PACK_SEAL_PARAMS } from "./packPhoto.params";

test("the card holds the five numbers, each from PACK_SEAL_PARAMS", () => {
  assert.deepEqual(PACK_SEAL_CARD, {
    adviser: "pack_seal_vision@0",
    expected_output_format: "{ bag: 'sealed' | 'open' | 'no_bag', confidence: number }",
    max_latency_ms: 4000,
    min_quality_score: 0.9,
    cost_cap_per_call: 0.0006,
    deterministic_fallback: "the 12-S03 freshness check only; no seal answer",
  });
  assert.equal(PACK_SEAL_CARD.max_latency_ms, PACK_SEAL_PARAMS.maxMs);
  assert.equal(PACK_SEAL_CARD.min_quality_score, PACK_SEAL_PARAMS.floor);
  assert.equal(PACK_SEAL_CARD.cost_cap_per_call, PACK_SEAL_PARAMS.costCapUsd);
});

test("the card passes the F4 check", () => {
  assert.deepEqual(adviserCardCheck(PACK_SEAL_CARD), { ok: true });
});

test("the rule alone is unsure on every v0 row and scores 0: it cannot see a seal", () => {
  const got = packSealScoreOf(PACK_SEAL_GOLDEN_V0.cases.map((c) => ({ truth: c.want.bag, guess: packSealRuleGuess(c.seen) })));
  assert.equal(got.unsure, 20);
  assert.equal(got.score, 0);
});
