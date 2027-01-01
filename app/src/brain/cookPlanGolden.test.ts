// 5-S26: the six fixed days for the cook plan replay.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COOK_PLAN_PARAMS } from "./cookPlan.params";
import { cookPlan } from "./cookPlan";
import { COOK_PLAN_DAYS } from "./golden/cookPlan.golden";

test("there are 6 made-up days with the six names in order", () => {
  assert.deepEqual(COOK_PLAN_DAYS.map((d) => d.name), ["quiet", "rush", "zero orders", "sold out", "pot clash", "to order only"]);
  for (const d of COOK_PLAN_DAYS) assert.equal(d.madeUp, true, d.name);
});

test("each saved plan is what the rule gives today", () => {
  for (const d of COOK_PLAN_DAYS) assert.deepEqual(cookPlan(d.seen, COOK_PLAN_PARAMS).chose, d.saved, d.name);
});

test("each saved line has exactly one result", () => {
  for (const d of COOK_PLAN_DAYS) {
    for (const l of d.saved.lines) assert.equal(d.results.filter((r) => r.dishId === l.dishId && r.readyBy === l.readyBy).length, 1, `${d.name} ${l.dishName} ${l.readyBy}`);
    assert.equal(d.results.length, d.saved.lines.length, d.name);
  }
});

test("the sold out day has one result that sold out", () => {
  const day = COOK_PLAN_DAYS.find((d) => d.name === "sold out");
  assert.equal(day?.results.filter((r) => r.soldOutAt !== null).length, 1);
});

test("the six days cover clash, to order and no plan", () => {
  const by = Object.fromEntries(COOK_PLAN_DAYS.map((d) => [d.name, d.saved]));
  assert.equal(by["zero orders"].basis, "none");
  assert.equal(by["pot clash"].clashes.length, 1);
  assert.deepEqual(by["to order only"].toOrder, [{ dishId: "d-roti", dishName: "Roti", portions: 121 }]);
});
