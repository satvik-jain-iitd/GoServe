// A6-S10: the gate of the shadow risk rule: too few bad orders to judge it. It only reports; nothing is switched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { riskGateOf } from "./riskGate";
import { RISK_GATE_PARAMS } from "./riskRule.params";

test("too few", () => {
  assert.deepEqual(riskGateOf(12, RISK_GATE_PARAMS), { state: "too_few_cases", have: 12, need: 30, text: "too few cases: 12 of 30" });
});

test("enough", () => {
  assert.deepEqual(riskGateOf(31, RISK_GATE_PARAMS), { state: "enough_to_try", have: 31, need: 30, text: "enough to try: 31 of 30" });
  assert.equal(riskGateOf(30, RISK_GATE_PARAMS).state, "enough_to_try");
  assert.equal(riskGateOf(29, RISK_GATE_PARAMS).state, "too_few_cases");
});

test("zero", () => {
  assert.equal(riskGateOf(0, RISK_GATE_PARAMS).text, "too few cases: 0 of 30");
});
