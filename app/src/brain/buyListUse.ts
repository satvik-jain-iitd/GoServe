// 10-S20: tomorrow's ingredient sheet (5-S07) as g, ml and pieces per item, the unit of the stock sum (10-S03).
import type { IngredientSheet } from "./ingredientSheet";
import { stockBaseOf, stockItemKey } from "./stockCount";

/** Item key to base units (g, ml, pc). noRecipe and problems add nothing: no total is made up for them. */
export function buyListUseOf(sheet: IngredientSheet): Record<string, number> {
  const use: Record<string, number> = {};
  for (const t of sheet.totals) {
    const b = stockBaseOf(t.amount, t.unit);
    if (!b) continue;
    const item = stockItemKey(t.item);
    use[item] = (use[item] ?? 0) + b.base;
  }
  return use;
}
