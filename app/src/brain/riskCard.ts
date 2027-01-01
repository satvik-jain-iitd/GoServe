// A6-S18: the five numbers for any later risk adviser (architecture.eval of epic A6). No model exists or is allowed yet.
import type { AdviserCard } from "./adviserCard";

export const RISK_ADVISER_CARD: Readonly<AdviserCard> = Object.freeze({
  adviser: "risk_none@0",
  expected_output_format: "{ level: 'low' | 'check' | 'high', reasons: RiskReason[], confidence: number 0 to 1 } for one RiskSeen (no future adviser exists; this is its card)",
  max_latency_ms: 300,
  // catch at least 0.8 of bad orders on golden v1 (after 30 bad), and stop no more good orders per 100 than risk_rule@1 on the same rows
  min_quality_score: 0.8,
  cost_cap_per_call: 0, // no model call is built or allowed; a later call needs the owner's yes and F4's seat
  deterministic_fallback: "risk_rule@1 (riskRule with RISK_RULE_PARAMS); it is the only decider in version 1",
});
