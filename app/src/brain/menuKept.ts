// 11-S04: the money a dish keeps per plate: the price paid less what it cost to make that day (6-S04).
import { dishCostOn, type DishCost } from "./dishCost";
import type { MenuSaleLine } from "./menuWindow";
import { istDayOf } from "./time";

export type MenuKept = { plates: number; keptPaise: number; keptPerPlate: number };

const good = (n: number) => Number.isFinite(n) && n > 0;

/** Kept money per dish. A dish with any line that has no cost that day is in noCost, never counted as 0. Bad lines are menuWindowOf's to list. */
export function menuKeptOf(lines: readonly MenuSaleLine[], costs: readonly DishCost[]): { byDish: Record<string, MenuKept>; noCost: string[] } {
  const byDish: Record<string, MenuKept> = {};
  const noCost = new Set<string>();
  for (const l of lines) {
    if (!good(l.plates) || !good(l.pricePaise)) continue;
    const cost = dishCostOn(costs, l.dishId, istDayOf(l.placedAt));
    if (cost === null) { noCost.add(l.dishId); continue; }
    const d = (byDish[l.dishId] ??= { plates: 0, keptPaise: 0, keptPerPlate: 0 });
    d.plates += l.plates;
    d.keptPaise += l.plates * (l.pricePaise - cost);
  }
  for (const id of noCost) delete byDish[id];
  for (const d of Object.values(byDish)) d.keptPerPlate = Math.round(d.keptPaise / d.plates);
  return { byDish, noCost: [...noCost] };
}
