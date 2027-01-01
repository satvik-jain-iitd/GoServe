// 5-S07: add up the recipes of the day's plan into one list of what to take out.
export type RecipeUnit = "kg" | "g" | "l" | "ml" | "pc";
export type RecipeLine = { dishId: string; makesPortions: number; item: string; amount: number; unit: string };
export type IngredientTotal = { item: string; amount: number; unit: "kg" | "l" | "pc" };
export type IngredientSheet = { totals: IngredientTotal[]; noRecipe: string[]; problems: string[] };

/** Each unit as its big unit and the factor to it. */
const INGREDIENT_UNITS: Record<RecipeUnit, [IngredientTotal["unit"], number]> = { kg: ["kg", 1], g: ["kg", 1000], l: ["l", 1], ml: ["l", 1000], pc: ["pc", 1] };

/** portions / makesPortions * amount, per item (trimmed, lowercased). Bad lines go to problems and add to nothing. */
export function ingredientSheetOf(planned: { dishId: string; dishName: string; portions: number }[], recipes: RecipeLine[]): IngredientSheet {
  const sums = new Map<string, IngredientTotal>();
  const mixed = new Set<string>();
  const noRecipe: string[] = [];
  const problems: string[] = [];
  for (const dish of planned) {
    const lines = recipes.filter((r) => r.dishId === dish.dishId);
    if (!lines.length) noRecipe.push(dish.dishName);
    for (const r of lines) {
      const unit = Object.hasOwn(INGREDIENT_UNITS, r.unit) ? INGREDIENT_UNITS[r.unit as RecipeUnit] : null;
      if (!unit) { problems.push(`${dish.dishName}: unit ${r.unit} is not allowed`); continue; }
      if (!(r.makesPortions >= 1)) { problems.push(`${dish.dishName}: makesPortions must be 1 or more`); continue; }
      if (!(r.amount > 0)) { problems.push(`${dish.dishName}: amount must be above 0`); continue; }
      const item = r.item.trim().toLowerCase();
      const add = (dish.portions / r.makesPortions) * (r.amount / unit[1]);
      const had = sums.get(item);
      if (!had) sums.set(item, { item, amount: add, unit: unit[0] });
      else if (had.unit === unit[0]) had.amount += add;
      else if (!mixed.has(item)) { mixed.add(item); problems.push(`${item}: met in ${had.unit} and ${unit[0]}`); }
    }
  }
  const totals = [...sums.values()]
    .filter((t) => !mixed.has(t.item))
    .map((t) => ({ ...t, amount: Math.round(t.amount * 1000) / 1000 }))
    .sort((a, b) => (a.item < b.item ? -1 : a.item > b.item ? 1 : 0));
  return { totals, noRecipe, problems };
}
