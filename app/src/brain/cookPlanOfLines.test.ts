import { test } from "node:test";
import assert from "node:assert/strict";
import type { CookCard } from "./cookCard";
import { COOK_PLAN_PARAMS } from "./cookPlan.params";
import { cookPlan, type CookPlanDish, type CookPlanSeen } from "./cookPlan";
import { cookPlanLinesOf } from "./cookPlanDiary";
import { cookPlanOfLines } from "./cookPlanOfLines";
import type { CookDemand } from "./cookWaves";
import type { DecisionLine } from "./diary";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const slot = (from: string, to: string, portions: number): CookDemand => ({ from: at(from), to: at(to), portions });
const card = (dishId: string, dishName: string, cookMin = 40): CookCard =>
  ({ dishId, dishName, mode: "batch", portionsPerBatch: 20, smallestBatch: 10, cookMin, holdMin: 120 });
const lunch = [slot("12:00", "12:30", 12), slot("12:30", "13:00", 20), slot("13:00", "13:30", 16), slot("13:30", "14:00", 8), slot("14:00", "14:30", 4)];
const dal: CookPlanDish = { dishId: "d-dal", dishName: "Dal Tadka", card: card("d-dal", "Dal Tadka"), demand: lunch };
const rice: CookPlanDish = { dishId: "d-rice", dishName: "Jeera Rice", card: card("d-rice", "Jeera Rice", 30), demand: [slot("12:00", "12:30", 36)] };
const made = (dishes: CookPlanDish[], kitchenId = "K1", potLimit: number | null = null) => {
  const seen: CookPlanSeen = { now: at("06:00"), kitchenId, day: "2026-12-12", potLimit, dishes };
  const d = cookPlan(seen, COOK_PLAN_PARAMS);
  return { d, lines: cookPlanLinesOf(seen, d).lines };
};

test("two waves come back in startBy order with basis forecast", () => {
  const { d, lines } = made([dal]);
  const plan = cookPlanOfLines([...lines].reverse(), "K1", "2026-12-12");
  assert.deepEqual(plan, { basis: "forecast", lines: d.chose.lines, clashes: [], limitKnown: false, noCard: [], toOrder: [] });
  assert.deepEqual(plan?.lines.map((l) => l.startBy), [at("11:10"), at("12:40")]);
});

test("other kinds and other kitchens are left out", () => {
  const k1 = made([dal]).lines, k2 = made([rice], "K2").lines;
  const other: DecisionLine = { ...k1[0], id: "forecast:K1:x", kind: "forecast" };
  const plan = cookPlanOfLines([...k1, ...k2, other], "K1", "2026-12-12");
  assert.deepEqual(plan?.lines.map((l) => l.dishName), ["Dal Tadka", "Dal Tadka"]);
});

test("a clash on two lines comes back once", () => {
  const { d, lines } = made([dal, rice], "K1", 4);
  assert.equal(lines.length, 2);
  const plan = cookPlanOfLines(lines, "K1", "2026-12-12");
  assert.deepEqual(plan?.clashes, d.chose.clashes);
  assert.equal(plan?.clashes.length, 1);
  assert.equal(plan?.limitKnown, true);
  assert.deepEqual(plan?.lines, d.chose.lines);
});

test("another day is left out, and no line gives null", () => {
  assert.equal(cookPlanOfLines(made([dal]).lines, "K1", "2026-12-13"), null);
  assert.equal(cookPlanOfLines([], "K1", "2026-12-12"), null);
});
