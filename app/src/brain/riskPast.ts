// A6-S03: the risk signals of a new order, from the customer's past orders. Shadow only: it never blocks an order.
// Web d7bd1305: rider_refused writes cancel_reason 'refused_at_door' (supabase/migrations/20261124170000_payment_state_consistent.sql:6-17);
// money_due_reason values (20261124230000_money_not_collected.sql:5-11). No name, phone or address field gets in.
import { riskLabelOf } from "./riskLabel";
import type { RiskRuleParams } from "./riskRule.params";
import type { RiskSignals } from "./riskSignals";
import { istHourOf, minutesBetween } from "./time";

/** stopCode: A2's code (refused_at_door, not_at_home ...) or the server's cancel_reason. */
export type RiskPastOrder = { placedAt: string; status: string; stopCode: string | null; moneyDueReason: string | null };
export type RiskNewOrder = { placedAt: string; billPaise: number };

/** Each past order is counted by its end label (riskLabelOf, A6-S06), so the signals and the score use one reading. */
export function riskSignalsOf(order: RiskNewOrder, past: readonly RiskPastOrder[], params: RiskRuleParams): RiskSignals {
  const before = past.filter((o) => minutesBetween(o.placedAt, order.placedAt) > 0);
  const s: RiskSignals = {
    pastDelivered: 0, pastRefused: 0, pastNotHome: 0, pastMoneyNotCollected: 0,
    ordersLast60Min: before.filter((o) => minutesBetween(o.placedAt, order.placedAt) <= params.burstWindowMin).length,
    billRs: Math.round(order.billPaise / 100),
    firstOrder: before.length === 0,
    placedHour: istHourOf(order.placedAt),
  };
  for (const o of before) {
    const l = riskLabelOf(o);
    if (l?.label === "good") s.pastDelivered++;
    else if (l?.cause === "refused_at_door") s.pastRefused++;
    else if (l?.cause === "not_at_home") s.pastNotHome++;
    else if (l?.cause === "money_not_collected") s.pastMoneyNotCollected++;
  }
  return s;
}
