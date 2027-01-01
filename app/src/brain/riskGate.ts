// A6-S10: the gate of the shadow risk rule. With fewer bad orders than minBad, nobody can judge it. It only reports.
import type { RiskGateParams } from "./riskRule.params";

export type RiskGate = { state: "too_few_cases" | "enough_to_try"; have: number; need: number; text: string };

export function riskGateOf(badLabelled: number, params: RiskGateParams): RiskGate {
  const need = params.minBad;
  return badLabelled >= need
    ? { state: "enough_to_try", have: badLabelled, need, text: `enough to try: ${badLabelled} of ${need}` }
    : { state: "too_few_cases", have: badLabelled, need, text: `too few cases: ${badLabelled} of ${need}` };
}
