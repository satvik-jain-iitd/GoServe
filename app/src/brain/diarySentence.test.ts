// F2-S14: one plain sentence for each line (the web Ops line style, suggestionText in OpsScreen.tsx).
import { test } from "node:test";
import assert from "node:assert/strict";
import { diarySentence } from "./diarySentence";
import type { DecisionKind, DecisionLine } from "./diary";

const line = (kind: DecisionKind, ruleVersion: string, chose: Record<string, unknown>, o: Partial<DecisionLine> = {}): DecisionLine => ({
  id: "x", kind, at: "2026-12-11T07:10:00.000Z", orderId: "o-101", seen: { x: 1 }, ruleVersion, chose, ...o,
});
const R = "3f9a2c1e-77aa-4c1b-9d2e-0a1b2c3d4e5f";
const OUT = "2026-12-11T07:40:00.000Z";

test("a finished rider choice", () => {
  assert.equal(diarySentence(line("rider_choice", "rider_fewest_trips@3", { riderId: R }, { outcome: { readyToPickupMin: 9, late: false }, outcomeAt: OUT })),
    "Rule rider_fewest_trips, version 3, picked rider 3f9a2c1e. Picked up 9 min after ready. On time.");
});

test("an open rider choice", () => {
  assert.equal(diarySentence(line("rider_choice", "rider_fewest_trips@3", { riderId: R })),
    "Rule rider_fewest_trips, version 3, picked rider 3f9a2c1e. Not finished yet.");
});

test("a late promise", () => {
  assert.equal(diarySentence(line("promise", "promise_fixed@1", { promisedMin: 45 }, { outcome: { tookMin: 52, late: true, lateByMin: 7 }, outcomeAt: OUT })),
    "Rule promise_fixed, version 1, promised 45 min. Took 52 min. 7 min late.");
});

test("a cancelled kitchen pick and a ready time guess", () => {
  assert.equal(diarySentence(line("kitchen_pick", "kitchen_nearest@2", { kitchenId: "k1234567890" }, { outcome: { endedAs: "cancelled" }, outcomeAt: OUT })),
    "Rule kitchen_nearest, version 2, picked kitchen k1234567. Cancelled.");
  assert.equal(diarySentence(line("ready_time", "ready_time_median@1", { readyMin: 15 })),
    "Rule ready_time_median, version 1, guessed 15 min. Not finished yet.");
});

test("an old line", () => {
  assert.equal(diarySentence(line("rider_choice", "rider_rules_v2@unknown", { riderId: "r2" })),
    "Rule rider_rules_v2, version not saved, picked rider r2. Not finished yet.");
});

test("a kind with no sentence yet", () => {
  assert.equal(diarySentence(line("forecast", "forecast_median@1", { mid: 4 }, { orderId: undefined })),
    "Rule forecast_median, version 1, made a forecast decision.");
  assert.equal(diarySentence(line("cook_plan", "cook_plan@1", { a: 1 })), "Rule cook_plan, version 1, made a cook plan decision.");
});
