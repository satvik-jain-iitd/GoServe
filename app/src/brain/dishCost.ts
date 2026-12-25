// Epic 6 (6-S04): the cost of a dish on a given day. A new cost starts on its day and never rewrites an old day.
import type { IsoTime, IstDay } from "./time";

export type DishCost = { dishId: string; costPaise: number; fromDay: IstDay; savedAt: IsoTime };

/** The cost that was true on `day`: the latest start day on or before it; on one start day, the one typed last. Null, never 0, when none. */
export function dishCostOn(costs: readonly DishCost[], dishId: string, day: IstDay): number | null {
  let best: DishCost | null = null;
  for (const c of costs) {
    if (c.dishId !== dishId || c.fromDay > day) continue;
    if (!best || c.fromDay > best.fromDay || (c.fromDay === best.fromDay && Date.parse(c.savedAt) > Date.parse(best.savedAt))) best = c;
  }
  return best ? best.costPaise : null;
}
