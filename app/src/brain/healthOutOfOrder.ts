// F3-S03: step times in the wrong order are marked. Only the steps that have a time are compared, each with the next.
import { healthBaseOf, healthFinding, healthUsesOfStep, HEALTH_STEPS, HEALTH_USES, type HealthFinding, type HealthOrder } from "./health";
import type { HealthParams } from "./health.params";

/** Runs on cancelled orders too. The same second is not out of order. Spoils = the uses of both steps. */
export function healthOutOfOrder(order: HealthOrder, params: HealthParams): HealthFinding[] {
  const kept = HEALTH_STEPS.filter((s) => order.steps[s] && !Number.isNaN(Date.parse(order.steps[s]!)));
  const out: HealthFinding[] = [];
  for (let i = 1; i < kept.length; i++) {
    const from = kept[i - 1], to = kept[i];
    const seconds = (Date.parse(order.steps[to]!) - Date.parse(order.steps[from]!)) / 1000;
    if (seconds >= 0) continue;
    const hit = new Set([...healthUsesOfStep(from), ...healthUsesOfStep(to)]);
    out.push(healthFinding("out_of_order", healthBaseOf(order, params), { from, to, seconds }, HEALTH_USES.filter((u) => hit.has(u))));
  }
  return out;
}
