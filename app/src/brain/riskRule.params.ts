// A6-S02: every number of the pay-at-door risk rule, with a version (architecture.md 2.5).
// The owner's rule: the risk rule only scores in shadow. It never blocks or changes an order. Every action is off.
import { PARAMS_VERSION, type Params } from "./params";

export type RiskRuleParams = Params & Readonly<{ checkRefusals: number; highRefusals: number; checkMoneyNotPaid: number; bigFirstBillRs: number; burstOrders: number; burstWindowMin: number; lateHourFrom: number }>;

export const RISK_RULE_PARAMS: RiskRuleParams = Object.freeze({
  version: "risk_rule@1",
  checkRefusals: 1,     // one past refusal is worth a look: it may be a one-off
  highRefusals: 2,      // two past refusals is a pattern, not bad luck
  checkMoneyNotPaid: 1, // one past order where the money was not collected is worth a look
  bigFirstBillRs: 500,  // a first order above two home thalis is rare for a new customer
  burstOrders: 3,       // three orders in one hour from one customer is rare for a home thali
  burstWindowMin: 60,   // the window for the burst count: one sitting
  lateHourFrom: 23,     // India hour; orders from 11 pm on are few, and harder to check at the door
});

export type RiskActionName = "kitchen_calls_first";
export type RiskActionParams = Params & Readonly<{ mode: "shadow" | "live"; on: readonly RiskActionName[] }>;

/** The owner's yes is a new version (risk_action@2); the undo is a revert of that commit. */
export const RISK_ACTION_PARAMS: RiskActionParams = Object.freeze({
  version: "risk_action@1",
  mode: "shadow",                      // score and log only
  on: Object.freeze([]) as readonly RiskActionName[], // no action is on
});

export type RiskGateParams = Params & Readonly<{ minBad: number }>;

export const RISK_GATE_PARAMS: RiskGateParams = Object.freeze({
  version: "risk_gate@1",
  minBad: 30, // fewer bad orders than this is too few to judge the rule
});

const RISK_RULE_KEYS = ["checkRefusals", "highRefusals", "checkMoneyNotPaid", "bigFirstBillRs", "burstOrders", "burstWindowMin", "lateHourFrom"] as const;

/** For a rule params object: `missing:<key>` or `bad:<key>`; [] means good. */
export function riskParamsCheck(p: unknown): string[] {
  const o = (typeof p === "object" && p !== null ? p : {}) as Record<string, unknown>;
  const out: string[] = [];
  if (o.version === undefined) out.push("missing:version");
  else if (typeof o.version !== "string" || !PARAMS_VERSION.test(o.version)) out.push("bad:version");
  for (const k of RISK_RULE_KEYS) {
    if (o[k] === undefined) out.push(`missing:${k}`);
    else if (typeof o[k] !== "number" || !Number.isFinite(o[k]) || (o[k] as number) < 0) out.push(`bad:${k}`);
  }
  return out;
}
