// A6-S02: the risk rule's numbers, version 1 (rule, action switch, gate).
import { test } from "node:test";
import assert from "node:assert/strict";
import { RISK_ACTION_PARAMS, RISK_GATE_PARAMS, RISK_RULE_PARAMS, riskParamsCheck } from "./riskRule.params";
import { PARAMS_VERSION } from "./params";

test("v1 numbers", () => {
  assert.deepEqual(RISK_RULE_PARAMS, { version: "risk_rule@1", checkRefusals: 1, highRefusals: 2, checkMoneyNotPaid: 1, bigFirstBillRs: 500, burstOrders: 3, burstWindowMin: 60, lateHourFrom: 23 });
  assert.equal(Object.isFrozen(RISK_RULE_PARAMS), true);
});

test("a missing number is named", () => {
  assert.deepEqual(riskParamsCheck({ ...RISK_RULE_PARAMS, burstOrders: undefined }), ["missing:burstOrders"]);
  assert.deepEqual(riskParamsCheck(RISK_RULE_PARAMS), []);
  assert.deepEqual(riskParamsCheck({ ...RISK_RULE_PARAMS, version: "risk-rule@1" }), ["bad:version"]);
  assert.deepEqual(riskParamsCheck({ ...RISK_RULE_PARAMS, lateHourFrom: "23" }), ["bad:lateHourFrom"]);
  assert.deepEqual(riskParamsCheck(null), ["missing:version", "missing:checkRefusals", "missing:highRefusals", "missing:checkMoneyNotPaid", "missing:bigFirstBillRs", "missing:burstOrders", "missing:burstWindowMin", "missing:lateHourFrom"]);
});

test("the version text", () => {
  assert.equal(RISK_RULE_PARAMS.version, "risk_rule@1");
  assert.match(RISK_RULE_PARAMS.version, PARAMS_VERSION);
});

test("shadow by default", () => {
  assert.deepEqual(RISK_ACTION_PARAMS, { version: "risk_action@1", mode: "shadow", on: [] });
  assert.equal(Object.isFrozen(RISK_ACTION_PARAMS) && Object.isFrozen(RISK_ACTION_PARAMS.on), true);
  assert.deepEqual(RISK_GATE_PARAMS, { version: "risk_gate@1", minBad: 30 });
  assert.equal(Object.isFrozen(RISK_GATE_PARAMS), true);
  for (const p of [RISK_ACTION_PARAMS, RISK_GATE_PARAMS]) assert.match(p.version, PARAMS_VERSION);
});
