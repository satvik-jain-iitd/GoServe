// A6-S07: one diary line for each shadow risk check, and its end label as the outcome, set once. F2 does the checks.
import { diaryLine, type Decision, type DecisionLine, type DiaryRefused } from "./diary";
import { diaryWithOutcome } from "./diaryOutcome";
import type { RiskActionResult } from "./riskAction";
import type { RiskLabel } from "./riskLabel";
import type { RiskChose } from "./riskRule";
import type { RiskSeen } from "./riskSignals";

export type RiskLineInput = { id: string; orderId: string; kitchenId: string; seen: RiskSeen; decision: Decision<RiskChose>; action: RiskActionResult };

/** at = seen.now. chose holds the level, the reasons, the action and the would-be action. */
export function riskLineOf(i: RiskLineInput): DecisionLine | DiaryRefused {
  return diaryLine({ id: i.id, kind: "risk", at: i.seen.now, orderId: i.orderId, kitchenId: i.kitchenId, seen: i.seen, ruleVersion: i.decision.ruleVersion, chose: { ...i.decision.chose, ...i.action } });
}

export function riskLineWithLabel(line: DecisionLine, label: RiskLabel, at: string): DecisionLine | DiaryRefused {
  return diaryWithOutcome(line, label, at);
}
