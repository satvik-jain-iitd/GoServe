import { test } from "node:test";
import assert from "node:assert/strict";
import type { CookCard } from "./cookCard";
import { COOK_PLAN_PARAMS } from "./cookPlan.params";
import type { CookDemand } from "./cookWaves";
import { cookPlan, type CookPlanDish, type CookPlanSeen } from "./cookPlan";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const slot = (from: string, to: string, portions: number): CookDemand => ({ from: at(from), to: at(to), portions });
const P = { ...COOK_PLAN_PARAMS, version: "cook_plan_waves@3" };

const dalCard: CookCard = { dishId: "d-dal", dishName: "Dal Tadka", mode: "batch", portionsPerBatch: 20, smallestBatch: 10, cookMin: 40, holdMin: 120 };
const riceCard: CookCard = { dishId: "d-rice", dishName: "Jeera Rice", mode: "batch", portionsPerBatch: 20, smallestBatch: 10, cookMin: 30, holdMin: 120 };
const rotiCard: CookCard = { dishId: "d-roti", dishName: "Roti", mode: "to_order", portionsPerBatch: null, smallestBatch: null, cookMin: null, holdMin: null };
// The 5-S05 lunch slots, out of order on purpose.
const lunch = [slot("13:00", "13:30", 16), slot("12:00", "12:30", 12), slot("12:30", "13:00", 20), slot("13:30", "14:00", 8), slot("14:00", "14:30", 4)];
const dal: CookPlanDish = { dishId: "d-dal", dishName: "Dal Tadka", card: dalCard, demand: lunch };
const seen = (dishes: CookPlanDish[], potLimit: number | null = null): CookPlanSeen => ({ now: at("06:00"), kitchenId: "K1", day: "2026-12-12", potLimit, dishes });

test("the sample day gives two Dal Tadka lines", () => {
  const { chose } = cookPlan(seen([dal]), P);
  assert.equal(chose.basis, "forecast");
  assert.deepEqual(chose.lines.map(({ portions, batches, startBy, readyBy }) => ({ portions, batches, startBy, readyBy })), [
    { portions: 60, batches: [20, 20, 20], startBy: at("11:10"), readyBy: at("11:50") },
    { portions: 20, batches: [20], startBy: at("12:40"), readyBy: at("13:20") },
  ]);
  assert.deepEqual(chose.lines.map((l) => [l.dishId, l.dishName, l.forecast, l.small]), [["d-dal", "Dal Tadka", 48, false], ["d-dal", "Dal Tadka", 12, false]]);
});

test("ruleVersion names the rule and params version 3", () => {
  assert.equal(cookPlan(seen([dal]), P).ruleVersion, "cook_plan_waves@3");
});

test("no card and to order dishes get no line", () => {
  const { chose } = cookPlan(seen([
    { dishId: "d-rice", dishName: "Jeera Rice", card: null, demand: [slot("12:00", "12:30", 30)] },
    { dishId: "d-roti", dishName: "Roti", card: rotiCard, demand: [slot("12:00", "12:30", 60), slot("12:30", "13:00", 50)] },
  ]), P);
  assert.deepEqual(chose.noCard, ["Jeera Rice"]);
  assert.deepEqual(chose.toOrder, [{ dishId: "d-roti", dishName: "Roti", portions: 121 }]);
  assert.deepEqual(chose.lines, []);
});

test("a card with problems is under noCard too", () => {
  const { chose } = cookPlan(seen([{ dishId: "d-x", dishName: "Kheer", card: { ...dalCard, portionsPerBatch: null }, demand: [slot("12:00", "12:30", 30)] }]), P);
  assert.deepEqual(chose.noCard, ["Kheer"]);
});

test("a clash is told, not fixed", () => {
  const rice: CookPlanDish = { dishId: "d-rice", dishName: "Jeera Rice", card: riceCard, demand: [slot("12:00", "12:30", 36)] };
  const { chose } = cookPlan(seen([dal, rice], 4), P);
  assert.equal(chose.limitKnown, true);
  assert.deepEqual(chose.clashes, [{ from: at("11:20"), to: at("11:50"), needs: 5, limit: 4, dishes: ["Dal Tadka", "Jeera Rice"] }]);
  assert.equal(chose.lines.find((l) => l.dishName === "Dal Tadka")?.startBy, at("11:10"));
  assert.equal(chose.lines.find((l) => l.dishName === "Jeera Rice")?.startBy, at("11:20"));
  assert.deepEqual(chose.lines.map((l) => l.dishName), ["Dal Tadka", "Jeera Rice", "Dal Tadka"]);
});

test("an empty forecast gives no plan", () => {
  const { chose } = cookPlan(seen([{ ...dal, demand: [] }]), P);
  assert.equal(chose.basis, "none");
  assert.deepEqual(chose.lines, []);
  assert.deepEqual(chose.clashes, []);
  assert.equal(cookPlan(seen([{ ...dal, demand: [slot("12:00", "12:30", 0)] }]), P).chose.basis, "none");
});

test("the same seen twice gives the same answer", () => {
  assert.deepEqual(cookPlan(seen([dal], 4), P), cookPlan(seen([dal], 4), P));
});
