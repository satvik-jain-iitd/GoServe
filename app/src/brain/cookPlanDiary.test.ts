import { test } from "node:test";
import assert from "node:assert/strict";
import type { CookCard } from "./cookCard";
import { COOK_PLAN_PARAMS } from "./cookPlan.params";
import { cookPlan, type CookPlanDish, type CookPlanSeen } from "./cookPlan";
import { cookPlanLineId, cookPlanLinesOf } from "./cookPlanDiary";
import type { CookDemand } from "./cookWaves";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const slot = (from: string, to: string, portions: number): CookDemand => ({ from: at(from), to: at(to), portions });
const card = (dishId: string, dishName: string, cookMin = 40): CookCard =>
  ({ dishId, dishName, mode: "batch", portionsPerBatch: 20, smallestBatch: 10, cookMin, holdMin: 120 });
const lunch = [slot("12:00", "12:30", 12), slot("12:30", "13:00", 20), slot("13:00", "13:30", 16), slot("13:30", "14:00", 8), slot("14:00", "14:30", 4)];
const dal: CookPlanDish = { dishId: "d-dal", dishName: "Dal Tadka", card: card("d-dal", "Dal Tadka"), demand: lunch };
const seenOf = (dishes: CookPlanDish[], now = at("06:00"), potLimit: number | null = null): CookPlanSeen =>
  ({ now, kitchenId: "K1", day: "2026-12-12", potLimit, dishes });

test("one Dal Tadka line", () => {
  const seen = seenOf([dal]);
  const d = cookPlan(seen, COOK_PLAN_PARAMS);
  const { lines, refused } = cookPlanLinesOf(seen, d);
  assert.deepEqual(refused, []);
  assert.equal(lines.length, 1);
  const l = lines[0];
  assert.equal(l.id, "cook_plan:K1:2026-12-12:d-dal");
  assert.equal(l.kind, "cook_plan");
  assert.equal(l.kitchenId, "K1");
  assert.equal(l.at, at("06:00"));
  assert.equal(l.ruleVersion, d.ruleVersion);
  assert.deepEqual(l.chose, { basis: "forecast", dishId: "d-dal", lines: d.chose.lines, clashes: [] });
  assert.equal((l.chose.lines as unknown[]).length, 2);
});

test("seen holds what the rule got for that dish", () => {
  const seen = seenOf([dal], at("06:00"), 4);
  const { lines } = cookPlanLinesOf(seen, cookPlan(seen, COOK_PLAN_PARAMS));
  assert.deepEqual(lines[0].seen, { now: at("06:00"), day: "2026-12-12", kitchenId: "K1", potLimit: 4, card: dal.card, demand: lunch });
});

test("3 dishes with lines and 1 with no card give 3 lines", () => {
  const seen = seenOf([dal, { ...dal, dishId: "d-rice", dishName: "Jeera Rice", card: card("d-rice", "Jeera Rice") },
    { ...dal, dishId: "d-kheer", dishName: "Kheer", card: card("d-kheer", "Kheer") }, { ...dal, dishId: "d-x", dishName: "Raita", card: null }]);
  assert.equal(cookPlanLinesOf(seen, cookPlan(seen, COOK_PLAN_PARAMS)).lines.length, 3);
});

test("the id has no time in it", () => {
  const a = seenOf([dal], at("06:00")), b = seenOf([dal], at("11:00"));
  assert.equal(cookPlanLinesOf(a, cookPlan(a, COOK_PLAN_PARAMS)).lines[0].id, cookPlanLinesOf(b, cookPlan(b, COOK_PLAN_PARAMS)).lines[0].id);
  assert.equal(cookPlanLineId("K1", "2026-12-12", "d-dal"), "cook_plan:K1:2026-12-12:d-dal");
});

test("a clash goes on the line of each dish it names", () => {
  const rice: CookPlanDish = { dishId: "d-rice", dishName: "Jeera Rice", card: card("d-rice", "Jeera Rice", 30), demand: [slot("12:00", "12:30", 36)] };
  const kheer: CookPlanDish = { dishId: "d-kheer", dishName: "Kheer", card: card("d-kheer", "Kheer"), demand: [slot("16:00", "16:30", 10)] };
  const seen = seenOf([dal, rice, kheer], at("06:00"), 4);
  const { lines } = cookPlanLinesOf(seen, cookPlan(seen, COOK_PLAN_PARAMS));
  const by = Object.fromEntries(lines.map((l) => [l.chose.dishId, (l.chose.clashes as unknown[]).length]));
  assert.deepEqual(by, { "d-dal": 1, "d-rice": 1, "d-kheer": 0 });
});

test("a refused line is told, never thrown", () => {
  const seen = seenOf([dal]);
  const d = cookPlan(seen, COOK_PLAN_PARAMS);
  assert.deepEqual(cookPlanLinesOf(seen, { ...d, ruleVersion: "" }), { lines: [], refused: ["rule_version_missing"] });
});
