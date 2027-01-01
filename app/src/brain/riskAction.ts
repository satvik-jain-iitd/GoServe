// A6-S05: the action for a risk level. The owner's rule: shadow only, every action off by default (RISK_ACTION_PARAMS).
// The would-be action is kept beside it, so the diary shows what would have happened. There is no block in version 1.
import type { RiskLevel } from "./riskRule";
import type { RiskActionName, RiskActionParams } from "./riskRule.params";

export type RiskAction = "none" | RiskActionName;
export type RiskActionResult = { action: RiskAction; wouldBe: RiskAction };

export function riskActionOf(level: RiskLevel, params: RiskActionParams): RiskActionResult {
  const wouldBe: RiskAction = level === "low" ? "none" : "kitchen_calls_first";
  const on = wouldBe !== "none" && params.mode === "live" && params.on.includes(wouldBe);
  return { action: on ? wouldBe : "none", wouldBe };
}
