// 10-S09: a suggested cost per plate from the recipe (5-S07) and the latest buy prices (10-S04).
// Only a suggestion: a person types the real dish cost (epic 6). Nothing here saves a cost.
import type { RecipeLine } from "./ingredientSheet";
import { purchaseCheck, type Purchase } from "./purchase";
import { stockBaseOf, stockItemKey } from "./stockCount";

export type PlateCost = { paise: number; suggested: true } | { paise: null; missing: string[]; suggested: true };

/** Item key to the pricePerBase (paise per g, ml or pc) of its latest good buy. */
export function plateCostPrices(buys: readonly Purchase[]): Record<string, number> {
  const latest = new Map<string, { at: number; price: number }>();
  for (const b of buys) {
    const c = purchaseCheck(b);
    if ("error" in c) continue;
    const at = Date.parse(c.boughtAt);
    const had = latest.get(c.item);
    if (!had || at > had.at) latest.set(c.item, { at, price: c.pricePerBase });
  }
  return Object.fromEntries([...latest].map(([item, v]) => [item, v.price]));
}

/** The lines of one dish. A line with a bad unit, bad portions or no price makes the cost null and names its item. */
export function plateCost(recipe: readonly RecipeLine[], prices: Record<string, number>): PlateCost {
  const missing: string[] = [];
  let perPlate = 0;
  for (const r of recipe) {
    const item = stockItemKey(r.item);
    const b = stockBaseOf(r.amount, r.unit);
    const price = Object.hasOwn(prices, item) ? prices[item] : undefined;
    if (!b || !(r.makesPortions >= 1) || price === undefined || !Number.isFinite(price)) { missing.push(item); continue; }
    perPlate += (b.base * price) / r.makesPortions;
  }
  if (missing.length || !recipe.length) return { paise: null, missing, suggested: true };
  return { paise: Math.ceil(Math.round(perPlate * 1000) / 1000), suggested: true }; // float dust never adds a paisa
}
