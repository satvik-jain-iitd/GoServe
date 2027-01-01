// F3-S02: a finished order with a step time missing is marked. The web gives null minutes and does not mark it.
import { healthBaseOf, healthFinding, healthUsesOfStep, HEALTH_STEPS, type HealthFinding, type HealthOrder } from "./health";
import type { HealthParams } from "./health.params";

/** Only delivered orders. One finding per missing step, in step order; it spoils the uses of that step. */
export function healthMissingStep(order: HealthOrder, params: HealthParams): HealthFinding[] {
  if (order.status !== "delivered") return [];
  return HEALTH_STEPS.filter((step) => !order.steps[step])
    .map((step) => healthFinding("missing_step", healthBaseOf(order, params), { step }, healthUsesOfStep(step)));
}
