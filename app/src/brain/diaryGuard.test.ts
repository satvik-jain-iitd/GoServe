// F2-S05: no name, phone, address or position in a line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaryGuard } from "./diaryGuard";
import { DIARY_GUARD_PARAMS } from "./diaryGuard.params";
import type { DecisionLine } from "./diary";
import { COOK_PLAN_PARAMS } from "./cookPlan.params";
import { cookPlan, type CookPlanSeen } from "./cookPlan";
import { cookPlanLinesOf } from "./cookPlanDiary";

const line = (o: Partial<DecisionLine> = {}): DecisionLine => ({
  id: "rider_choice:o-101:2026-12-11T07:10:00.000Z",
  kind: "rider_choice",
  at: "2026-12-11T07:10:00.000Z",
  seen: { riders: [{ id: "r1" }] },
  ruleVersion: "rider_fewest_trips@3",
  chose: { riderId: "r1" },
  ...o,
});

test("a phone inside a rider is caught with its path", () => {
  assert.deepEqual(diaryGuard(line({ seen: { riders: [{ id: "r1", phone: "9876543210" }] } })), ["personal_key:seen.riders.0.phone"]);
});

test("a drop point is caught", () => {
  const got = diaryGuard(line({ seen: { drop: { lat: 25.61, lng: 85.14 } } }));
  assert.deepEqual(got, ["personal_key:seen.drop.lat", "personal_key:seen.drop.lng"]);
});

test("keys written another way are caught", () => {
  assert.equal(diaryGuard(line({ seen: { Customer_Phone: "x", riderName: "y", drop_lat: 1 } })).length, 3);
});

test("late is not lat, and a clean line has no problem", () => {
  assert.deepEqual(diaryGuard(line({ outcome: { late: true, lateByMin: 7 } })), []);
  assert.deepEqual(diaryGuard(line()), []);
});

test("chose, outcome and shadow.chose are walked too", () => {
  const got = diaryGuard(line({
    chose: { riderId: "r1", riderPhone: "x" },
    outcome: { address: "x" },
    shadow: { adviser: "jev", version: "1", chose: { name: "x" }, ms: 5 },
  }));
  assert.deepEqual(got, ["personal_key:chose.riderPhone", "personal_key:outcome.address", "personal_key:shadow.chose.name"]);
});

test("the list is a setting", () => {
  const v2 = { ...DIARY_GUARD_PARAMS, version: "diary_guard@2", refusedWords: ["name", "phone", "email", "address", "house", "landmark"] };
  assert.deepEqual(diaryGuard(line({ seen: { drop: { lat: 25.61, lng: 85.14 } } }), v2), []);
});

test("W3c: a real cook plan line passes; only the exact key dishName is let through", () => {
  const at = (hm: string) => new Date(`2026-12-15T${hm}:00+05:30`).toISOString();
  const card = { dishId: "d-roti", dishName: "Butter Roti", mode: "batch" as const, portionsPerBatch: 6, smallestBatch: 1, cookMin: 15, holdMin: 60 };
  const seen: CookPlanSeen = { now: at("06:00"), kitchenId: "K1", day: "2026-12-15", potLimit: 2, dishes: [{ dishId: "d-roti", dishName: "Butter Roti", card, demand: [{ from: at("13:00"), to: at("14:00"), portions: 12 }] }] };
  const lines = cookPlanLinesOf(seen, cookPlan(seen, COOK_PLAN_PARAMS)).lines;
  assert.ok(lines.length > 0);
  for (const l of lines) assert.deepEqual(diaryGuard(l), [], l.id);
  const got = diaryGuard(line({ seen: { dishName: "Dal", customerName: "x", riderName: "y", name: "z", dish_name: "w" } }));
  assert.deepEqual(got, ["personal_key:seen.customerName", "personal_key:seen.riderName", "personal_key:seen.name", "personal_key:seen.dish_name"]);
});
