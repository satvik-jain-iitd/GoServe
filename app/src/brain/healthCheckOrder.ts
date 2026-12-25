// F3-S10: one call checks one order with every order rule. This list of seven is the only list of order rules;
// the golden test (F3-S13) checks it covers HEALTH_ORDER_CHECKS.
import type { HealthFinding, HealthOrder } from "./health";
import type { HealthParams } from "./health.params";
import { healthAccuracy } from "./healthAccuracy";
import { healthClosedWithoutCode } from "./healthClosedWithoutCode";
import { healthLateTaps } from "./healthLateTaps";
import { healthMissingStep } from "./healthMissingStep";
import { healthOutOfOrder } from "./healthOutOfOrder";
import { healthPingGap } from "./healthPingGap";
import { healthPingJump } from "./healthPingJump";

const HEALTH_ORDER_RULES = Object.freeze([
  healthMissingStep, healthOutOfOrder, healthLateTaps, healthClosedWithoutCode, healthPingGap, healthAccuracy, healthPingJump,
]);

const keyOf = (f: HealthFinding) => `${f.check}\u0000${JSON.stringify(f.detail)}`;

/** A synthetic kitchen's order gives []. Sorted by check name, then by the JSON of its detail. */
export function healthCheckOrder(order: HealthOrder, params: HealthParams): HealthFinding[] {
  if (order.synthetic) return [];
  return HEALTH_ORDER_RULES.flatMap((rule) => rule(order, params))
    .sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : keyOf(a) > keyOf(b) ? 1 : 0));
}
