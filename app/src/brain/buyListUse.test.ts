import { test } from "node:test";
import assert from "node:assert/strict";
import { buyListUseOf } from "./buyListUse";
import type { IngredientSheet } from "./ingredientSheet";

const sheet = (o: Partial<IngredientSheet> = {}): IngredientSheet => ({ totals: [], noRecipe: [], problems: [], ...o });

test("kg, l and pc turn into base units", () => {
  const s = sheet({ totals: [{ item: "toor dal", amount: 9.5, unit: "kg" }, { item: "oil", amount: 2, unit: "l" }, { item: "eggs", amount: 30, unit: "pc" }] });
  assert.deepEqual(buyListUseOf(s), { "toor dal": 9500, oil: 2000, eggs: 30 });
});

test("an empty sheet is an empty answer", () => {
  assert.deepEqual(buyListUseOf(sheet()), {});
});

test("noRecipe and problems add nothing", () => {
  assert.deepEqual(buyListUseOf(sheet({ noRecipe: ["Jeera Rice"], problems: ["Dal Tadka: unit cups is not allowed"] })), {});
});

test("the item name becomes the stock key, so two spellings add up", () => {
  const s = sheet({ totals: [{ item: "Toor Dal ", amount: 1, unit: "kg" }, { item: "toor dal", amount: 0.5, unit: "kg" }] });
  assert.deepEqual(buyListUseOf(s), { "toor dal": 1500 });
});
