// A6-S09: the scorer of the pay-at-door risk rule: bad orders caught and missed, good orders it would have stopped.
// Shadow only: "stopped" means flagged on paper; the rule never blocks an order.
import type { GoldenSet } from "./golden";
import type { RiskLabelName } from "./riskLabel";
import { riskRule, type RiskLevel } from "./riskRule";
import type { RiskRuleParams } from "./riskRule.params";
import type { RiskSeen } from "./riskSignals";

export type RiskScore = { bad: number; caught: number; missed: number; good: number; goodStopped: number; goodStoppedPer100: number | null; unknown: number; waiting: number };

/** Flagged means level check or high. A null label is waiting; unknown is counted apart. */
export function riskScoreOf(rows: readonly { level: RiskLevel; label: RiskLabelName | null }[]): RiskScore {
  const s: RiskScore = { bad: 0, caught: 0, missed: 0, good: 0, goodStopped: 0, goodStoppedPer100: null, unknown: 0, waiting: 0 };
  for (const { level, label } of rows) {
    const flagged = level === "check" || level === "high";
    if (label === null) s.waiting++;
    else if (label === "unknown") s.unknown++;
    else if (label === "bad") { s.bad++; if (flagged) s.caught++; else s.missed++; }
    else { s.good++; if (flagged) s.goodStopped++; }
  }
  if (s.good > 0) s.goodStoppedPer100 = Math.round((s.goodStopped / s.good) * 1000) / 10;
  return s;
}

export function riskRuleScore(set: GoldenSet<RiskSeen, { label: "bad" | "good" }>, params: RiskRuleParams): RiskScore & { setVersion: string; ruleVersion: string } {
  const rows = set.cases.map((c) => ({ level: riskRule(c.seen, params).chose.level, label: c.want.label }));
  return { ...riskScoreOf(rows), setVersion: set.version, ruleVersion: params.version };
}
