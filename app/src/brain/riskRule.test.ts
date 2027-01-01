// A6-S04: the risk rule, a level and its reasons. Shadow only: it never blocks or changes an order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { riskRule } from "./riskRule";
import { RISK_RULE_PARAMS } from "./riskRule.params";
import type { RiskSeen } from "./riskSignals";

const seen = (o: Partial<RiskSeen> = {}): RiskSeen => ({ now: "2026-12-12T08:00:00.000Z", pastDelivered: 3, pastRefused: 0, pastNotHome: 0, pastMoneyNotCollected: 0, ordersLast60Min: 0, billRs: 240, firstOrder: false, placedHour: 13, ...o });
const run = (o: Partial<RiskSeen>) => riskRule(seen(o), RISK_RULE_PARAMS).chose;

test("refused twice is high", () => {
  assert.equal(run({ pastRefused: 2 }).level, "high");
  assert.ok(run({ pastRefused: 2 }).reasons.includes("refused_before"));
  assert.deepEqual(run({ pastRefused: 1 }), { level: "check", reasons: ["refused_before"] });
});

test("big first bill is a check", () => {
  assert.deepEqual(run({ firstOrder: true, billRs: 650 }), { level: "check", reasons: ["big_first_bill"] });
  assert.equal(run({ firstOrder: true, billRs: 500 }).level, "check");
});

test("a small first order is low", () => {
  assert.deepEqual(run({ firstOrder: true, billRs: 240, placedHour: 13 }), { level: "low", reasons: [] });
});

test("many fast", () => {
  assert.deepEqual(run({ ordersLast60Min: 3 }), { level: "check", reasons: ["many_orders_fast"] });
  assert.equal(run({ ordersLast60Min: 2 }).level, "low");
});

test("late first order", () => {
  assert.deepEqual(run({ firstOrder: true, billRs: 240, placedHour: 23 }), { level: "check", reasons: ["late_first_order"] });
  assert.equal(run({ firstOrder: false, placedHour: 23 }).level, "low");
});

test("not at home alone is low, money not paid before is a check, and reasons keep the list order", () => {
  assert.equal(run({ pastNotHome: 3 }).level, "low");
  assert.deepEqual(run({ pastMoneyNotCollected: 1 }), { level: "check", reasons: ["money_not_paid_before"] });
  assert.deepEqual(run({ pastRefused: 2, pastMoneyNotCollected: 1, ordersLast60Min: 4 }), { level: "high", reasons: ["refused_before", "money_not_paid_before", "many_orders_fast"] });
});

test("version and purity", () => {
  assert.equal(riskRule(seen(), RISK_RULE_PARAMS).ruleVersion, "risk_rule@1");
  const d = riskRule(seen({ firstOrder: true, billRs: 650 }), { ...RISK_RULE_PARAMS, version: "risk_rule@0", bigFirstBillRs: 700 });
  assert.deepEqual(d, { chose: { level: "low", reasons: [] }, ruleVersion: "risk_rule@0" });
});

test("the money-not-paid limit comes from the params", () => {
  const p = { ...RISK_RULE_PARAMS, checkMoneyNotPaid: 2 };
  assert.deepEqual(riskRule(seen({ pastMoneyNotCollected: 1 }), p).chose, { level: "low", reasons: [] });
  assert.deepEqual(riskRule(seen({ pastMoneyNotCollected: 2 }), p).chose, { level: "check", reasons: ["money_not_paid_before"] });
});
