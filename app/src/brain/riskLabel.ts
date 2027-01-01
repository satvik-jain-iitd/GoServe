// A6-S06: each ended order labelled bad, good or unknown, so the shadow risk rule can be scored. It never changes an order.
// Web money_due_reason values: supabase/migrations/20261124230000_money_not_collected.sql:8-11 (d7bd1305). A2-S01 splits refused_at_door and not_at_home.

export type RiskLabelName = "bad" | "good" | "unknown";
/** cause: refused_at_door, not_at_home, money_not_collected, or the stop code (or money reason) for unknown. */
export type RiskLabel = { label: RiskLabelName; cause: string | null };
export type RiskEnd = { status: string; stopCode: string | null; moneyDueReason: string | null };

const RISK_BAD_STOPS: readonly string[] = ["refused_at_door", "not_at_home"];

/** Null while the order has not ended. */
export function riskLabelOf(end: RiskEnd): RiskLabel | null {
  if (end.status === "delivered") {
    if (end.moneyDueReason === null) return { label: "good", cause: null };
    // the money may have come by UPI
    if (end.moneyDueReason === "says_already_paid") return { label: "unknown", cause: "says_already_paid" };
    return { label: "bad", cause: "money_not_collected" };
  }
  if (end.status === "cancelled") {
    if (end.stopCode !== null && RISK_BAD_STOPS.includes(end.stopCode)) return { label: "bad", cause: end.stopCode };
    return { label: "unknown", cause: end.stopCode };
  }
  return null;
}
