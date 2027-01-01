import { test } from "node:test";
import assert from "node:assert/strict";
import { RISK_GOLDEN } from "./golden/risk.golden";
import type { RiskLabelName } from "./riskLabel";
import type { RiskLevel } from "./riskRule";
import { RISK_RULE_PARAMS } from "./riskRule.params";
import { riskRuleScore, riskScoreOf } from "./riskScore";

const r = (level: RiskLevel, label: RiskLabelName | null) => ({ level, label });
const tenGood = [r("check", "good"), ...Array.from({ length: 9 }, () => r("low", "good"))];

test("caught and missed: 3 bad rows at check, high and low give caught 2 and missed 1", () => {
  const got = riskScoreOf([r("check", "bad"), r("high", "bad"), r("low", "bad")]);
  assert.deepEqual([got.bad, got.caught, got.missed], [3, 2, 1]);
});

test("good stopped: 10 good rows with 1 at check give 1 and 10 per 100; no good rows give null", () => {
  const got = riskScoreOf(tenGood);
  assert.deepEqual([got.good, got.goodStopped, got.goodStoppedPer100], [10, 1, 10]);
  assert.equal(riskScoreOf([r("high", "bad")]).goodStoppedPer100, null);
});

test("unknown and waiting rows are counted apart and change no other number", () => {
  const before = riskScoreOf(tenGood);
  const after = riskScoreOf([...tenGood, r("high", "unknown"), r("check", "unknown"), r("high", null)]);
  assert.deepEqual({ ...after, unknown: 0, waiting: 0 }, before);
  assert.deepEqual([after.unknown, after.waiting], [2, 1]);
});

test("the rule's own score on golden set v0 with params v1", () => {
  const got = riskRuleScore(RISK_GOLDEN, RISK_RULE_PARAMS);
  assert.equal(got.setVersion, "risk_golden@0");
  assert.equal(got.ruleVersion, "risk_rule@1");
  assert.equal(got.caught + got.missed, 6);
  assert.equal(got.good, 14);
  // Pinned on 11 Dec 2026. A change here means the rule or the set changed.
  assert.deepEqual([got.caught, got.goodStopped], [PINNED_CAUGHT, PINNED_GOOD_STOPPED]);
});
const PINNED_CAUGHT = 5, PINNED_GOOD_STOPPED = 2; // big first bill and late first order are the two good rows flagged
