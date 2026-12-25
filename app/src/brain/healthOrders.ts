// F3-S24: the orders that ended on one India day, built from their step rows, so the checks can run
// when a page is opened, before any night run exists. Event names: order_events (web 0001_schema.sql:34-42).
import { HEALTH_STEPS, type HealthOrder, type HealthStep } from "./health";
import { istDayOf } from "./time";

export type HealthEventRow = { order_id: string; kitchen_id: string; event: string; created_at: string };

const STEP_OF: Readonly<Record<string, HealthStep>> = Object.freeze(Object.fromEntries(HEALTH_STEPS.map((s) => [`order.${s}`, s])));

/** Sorted by orderId. An order with no delivered or cancelled row has not ended and is left out. The earliest row of a step wins. */
export function healthOrdersOf(day: string, events: readonly HealthEventRow[], syntheticKitchenIds: readonly string[]): HealthOrder[] {
  const groups = new Map<string, HealthEventRow[]>();
  for (const e of events) groups.set(e.order_id, [...(groups.get(e.order_id) ?? []), e]);
  const out: HealthOrder[] = [];
  for (const [orderId, rows] of groups) {
    const steps: Partial<Record<HealthStep, string>> = {};
    let cancelledAt: string | undefined, noCode = false;
    for (const r of rows) {
      if (Number.isNaN(Date.parse(r.created_at))) continue;
      const s = STEP_OF[r.event];
      if (s) { if (!steps[s] || Date.parse(r.created_at) < Date.parse(steps[s]!)) steps[s] = r.created_at; }
      else if (r.event === "order.cancelled") { if (!cancelledAt || Date.parse(r.created_at) < Date.parse(cancelledAt)) cancelledAt = r.created_at; }
      else if (r.event === "order.delivered_without_code") noCode = true;
    }
    const end = steps.delivered ?? cancelledAt;
    if (!end || istDayOf(end) !== day) continue;
    out.push({
      orderId, kitchenId: rows[0].kitchen_id, day, status: steps.delivered ? "delivered" : "cancelled",
      steps, closedWithoutCode: noCode, synthetic: syntheticKitchenIds.includes(rows[0].kitchen_id), pings: null,
    });
  }
  return out.sort((a, b) => (a.orderId < b.orderId ? -1 : a.orderId > b.orderId ? 1 : 0));
}
