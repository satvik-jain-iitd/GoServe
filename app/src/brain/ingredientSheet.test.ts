// 5-S07: one list of what to take out for the day.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ingredientSheetOf, type RecipeLine } from "./ingredientSheet";

const line = (dishId: string, makesPortions: number, item: string, amount: number, unit: string): RecipeLine => ({ dishId, makesPortions, item, amount, unit });
const dal = { dishId: "d-dal", dishName: "Dal Tadka", portions: 80 };
const fry = { dishId: "d-fry", dishName: "Dal Fry", portions: 20 };
const recipes = [line("d-dal", 20, "toor dal", 2, "kg"), line("d-fry", 20, "toor dal", 1500, "g")];

test("two dishes share toor dal: 9.5 kg", () => {
  assert.deepEqual(ingredientSheetOf([dal, fry], recipes), { totals: [{ item: "toor dal", amount: 9.5, unit: "kg" }], noRecipe: [], problems: [] });
});

test("a to order dish counts too: Roti 120 gives 12 kg atta", () => {
  const s = ingredientSheetOf([{ dishId: "d-roti", dishName: "Roti", portions: 120 }], [line("d-roti", 10, "atta", 1, "kg")]);
  assert.deepEqual(s.totals, [{ item: "atta", amount: 12, unit: "kg" }]);
});

test("a dish with no recipe is named, and the other totals still come", () => {
  const s = ingredientSheetOf([dal, { dishId: "d-rice", dishName: "Jeera Rice", portions: 40 }], recipes);
  assert.deepEqual(s.noRecipe, ["Jeera Rice"]);
  assert.deepEqual(s.totals, [{ item: "toor dal", amount: 8, unit: "kg" }]);
});

test("a bad unit is a problem and adds to no total", () => {
  const s = ingredientSheetOf([dal], [line("d-dal", 20, "toor dal", 2, "kg"), line("d-dal", 20, "ghee", 1, "cups")]);
  assert.deepEqual(s.problems, ["Dal Tadka: unit cups is not allowed"]);
  assert.deepEqual(s.totals, [{ item: "toor dal", amount: 8, unit: "kg" }]);
});

test("names meet: 'Toor Dal' and 'toor dal ' are one total", () => {
  const s = ingredientSheetOf([dal, fry], [line("d-dal", 20, "Toor Dal", 2, "kg"), line("d-fry", 20, "toor dal ", 1500, "g")]);
  assert.deepEqual(s.totals, [{ item: "toor dal", amount: 9.5, unit: "kg" }]);
});

test("ml and pc: oil in l and onions in pc, sorted by item", () => {
  const s = ingredientSheetOf([dal], [line("d-dal", 20, "onion", 6, "pc"), line("d-dal", 20, "oil", 250, "ml")]);
  assert.deepEqual(s.totals, [{ item: "oil", amount: 1, unit: "l" }, { item: "onion", amount: 24, unit: "pc" }]);
});

test("one item in kg and in l is a problem once and gets no total", () => {
  const s = ingredientSheetOf([dal, fry], [line("d-dal", 20, "ghee", 1, "kg"), line("d-fry", 20, "ghee", 1, "l"), line("d-dal", 20, "ghee", 1, "l")]);
  assert.deepEqual(s.totals, []);
  assert.deepEqual(s.problems, ["ghee: met in kg and l"]);
});

test("a recipe for under 1 portion, or an amount of 0, is a problem", () => {
  const s = ingredientSheetOf([dal], [line("d-dal", 0, "salt", 1, "kg"), line("d-dal", 20, "jeera", 0, "g")]);
  assert.deepEqual(s.problems, ["Dal Tadka: makesPortions must be 1 or more", "Dal Tadka: amount must be above 0"]);
  assert.deepEqual(s.totals, []);
});
