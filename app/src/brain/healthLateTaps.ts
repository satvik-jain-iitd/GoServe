// F3-S04: taps that come in a bunch are late taps. A weak tap (ready, arriving) too close to the strong stamp
// after it (the pick-up code, the door code), or a cook too short to be true, is marked (Ele.me VALID, Swiggy).
import { healthBaseOf, healthFinding, type HealthFinding, type HealthOrder, type HealthStep } from "./health";
import type { HealthParams } from "./health.params";

type HealthLateTapRow = readonly [check: string, from: HealthStep, to: HealthStep, key: "readyToPickupMinS" | "arrivingToDeliveredMinS" | "minCookS"];
const HEALTH_LATE_TAPS: readonly HealthLateTapRow[] = Object.freeze([
  ["ready_at_pickup", "ready", "picked_up", "readyToPickupMinS"],
  ["arriving_at_door", "arriving", "delivered", "arrivingToDeliveredMinS"],
  ["cook_too_short", "accepted", "ready", "minCookS"],
] as const);

/** A finding when both times exist and 0 <= seconds < the params number. Below 0 is out_of_order's job. */
export function healthLateTaps(order: HealthOrder, params: HealthParams): HealthFinding[] {
  const out: HealthFinding[] = [];
  for (const [check, from, to, key] of HEALTH_LATE_TAPS) {
    const a = order.steps[from], b = order.steps[to];
    if (!a || !b) continue;
    const seconds = (Date.parse(b) - Date.parse(a)) / 1000;
    if (seconds >= 0 && seconds < params[key]) out.push(healthFinding(check, healthBaseOf(order, params), { seconds }));
  }
  return out;
}
