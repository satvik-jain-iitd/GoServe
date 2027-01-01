// A6-S18: the adviser card for risk. No model yet; the rule is the only decider.
import { test } from "node:test";
import assert from "node:assert/strict";
import { adviserCardCheck } from "./adviserCard";
import { RISK_ADVISER_CARD as C } from "./riskCard";

test("the card passes", () => {
  assert.deepEqual(adviserCardCheck(C), { ok: true });
  assert.equal(Object.isFrozen(C), true);
});

test("the numbers", () => {
  assert.deepEqual([C.adviser, C.max_latency_ms, C.min_quality_score, C.cost_cap_per_call], ["risk_none@0", 300, 0.8, 0]);
});

test("the fallback", () => {
  assert.match(C.deterministic_fallback, /risk_rule@1/);
});
