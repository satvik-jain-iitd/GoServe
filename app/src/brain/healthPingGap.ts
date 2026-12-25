// F3-S06: a ride with no pings, or a long silence, is marked. The phone sends a ping every 10 s (RiderPing.kt).
// F1's rideSummary also counts a longest gap; F3 keeps its own, so a check never waits for F1.
import { healthBaseOf, healthFinding, type HealthFinding, type HealthOrder, type HealthPing } from "./health";
import type { HealthParams } from "./health.params";

/** The pings from picked_up to delivered, both ends in, sorted by time. null when pings were not read, the order was not delivered, or the ride has no two ends. */
export function healthRidePings(order: HealthOrder): HealthPing[] | null {
  const from = Date.parse(order.steps.picked_up ?? ""), to = Date.parse(order.steps.delivered ?? "");
  if (order.pings === null || order.status !== "delivered" || Number.isNaN(from) || Number.isNaN(to)) return null;
  return order.pings.filter((p) => { const t = Date.parse(p.at); return t >= from && t <= to; })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** no_pings, or one ping_gap for the longest silence (pick-up to first, each pair, last to delivery) above pingGapMaxS. */
export function healthPingGap(order: HealthOrder, params: HealthParams): HealthFinding[] {
  const pings = healthRidePings(order);
  if (!pings) return [];
  if (pings.length === 0) return [healthFinding("no_pings", healthBaseOf(order, params))];
  const times = [order.steps.picked_up!, ...pings.map((p) => p.at), order.steps.delivered!].map(Date.parse);
  let longestGapS = 0;
  for (let i = 1; i < times.length; i++) longestGapS = Math.max(longestGapS, Math.round((times[i] - times[i - 1]) / 1000));
  return longestGapS > params.pingGapMaxS ? [healthFinding("ping_gap", healthBaseOf(order, params), { longestGapS })] : [];
}
