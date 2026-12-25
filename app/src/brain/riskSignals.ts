// A6-S01: the one fixed shape of what the pay-at-door risk rule sees. No personal field gets in.
// It only scores and logs in shadow; it never blocks an order or a customer.
// Same check style as diaryCheck (F2-S04): a list of problems, empty means good. Web has no risk check.

export type RiskSignals = {
  pastDelivered: number;
  pastRefused: number;
  pastNotHome: number;
  pastMoneyNotCollected: number;
  ordersLast60Min: number;
  billRs: number;
  firstOrder: boolean;
  placedHour: number;
};
// The rule's seen; now is the check time (architecture 2.6).
export type RiskSeen = RiskSignals & { now: string };

export const RISK_SIGNAL_KEYS: readonly (keyof RiskSignals)[] = Object.freeze([
  "pastDelivered", "pastRefused", "pastNotHome", "pastMoneyNotCollected", "ordersLast60Min", "billRs", "firstOrder", "placedHour",
] as const);

const count = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
const RISK_SIGNAL_OK: Readonly<Record<keyof RiskSignals, (v: unknown) => boolean>> = Object.freeze({
  pastDelivered: count,
  pastRefused: count,
  pastNotHome: count,
  pastMoneyNotCollected: count,
  ordersLast60Min: count,
  billRs: (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0,
  firstOrder: (v: unknown) => typeof v === "boolean",
  placedHour: (v: unknown) => count(v) && (v as number) <= 23,
});

/** Problems as `missing:<key>`, `bad:<key>` or `not_allowed:<key>`; [] means good. */
export function riskSignalsCheck(x: unknown): string[] {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return ["bad:signals"];
  const o = x as Record<string, unknown>;
  const out: string[] = [];
  for (const k of RISK_SIGNAL_KEYS) {
    if (!(k in o)) out.push(`missing:${k}`);
    else if (!RISK_SIGNAL_OK[k](o[k])) out.push(`bad:${k}`);
  }
  for (const k of Object.keys(o)) {
    if (k === "now") { if (typeof o.now !== "string") out.push("bad:now"); }
    else if (!(RISK_SIGNAL_KEYS as readonly string[]).includes(k)) out.push(`not_allowed:${k}`);
  }
  return out;
}
