// A6-S04: the pay-at-door risk rule. A list of small rules, each a test on seen and a named reason with its level
// (borrowed from json-rules-engine: a condition plus a named event). Shadow only: it scores, it never blocks or changes an order.
// No web code. Shape of a decision function: architecture.md 2.7. Version 1 does not use not-at-home (the epic's risk 4).
import type { Decision } from "./diary";
import type { RiskRuleParams } from "./riskRule.params";
import type { RiskSeen } from "./riskSignals";

export type RiskLevel = "low" | "check" | "high";
export type RiskReason = "refused_before" | "money_not_paid_before" | "big_first_bill" | "many_orders_fast" | "late_first_order";
export type RiskChose = { level: RiskLevel; reasons: RiskReason[] };

const RISK_RULES: readonly ((s: RiskSeen, p: RiskRuleParams) => [RiskReason, RiskLevel] | null)[] = [
  (s, p) => (s.pastRefused >= p.highRefusals ? ["refused_before", "high"] : s.pastRefused >= p.checkRefusals ? ["refused_before", "check"] : null),
  (s, p) => (s.pastMoneyNotCollected >= p.checkMoneyNotPaid ? ["money_not_paid_before", "check"] : null),
  (s, p) => (s.firstOrder && s.billRs >= p.bigFirstBillRs ? ["big_first_bill", "check"] : null),
  (s, p) => (s.ordersLast60Min >= p.burstOrders ? ["many_orders_fast", "check"] : null),
  (s, p) => (s.firstOrder && s.placedHour >= p.lateHourFrom ? ["late_first_order", "check"] : null),
];
const RISK_RANK: Readonly<Record<RiskLevel, number>> = { low: 0, check: 1, high: 2 };

/** The level is the highest among the hits, low when none hit. Reasons keep the list order. */
export function riskRule(seen: RiskSeen, params: RiskRuleParams): Decision<RiskChose> {
  let level: RiskLevel = "low";
  const reasons: RiskReason[] = [];
  for (const rule of RISK_RULES) {
    const hit = rule(seen, params);
    if (!hit) continue;
    reasons.push(hit[0]);
    if (RISK_RANK[hit[1]] > RISK_RANK[level]) level = hit[1];
  }
  return { chose: { level, reasons }, ruleVersion: params.version };
}
