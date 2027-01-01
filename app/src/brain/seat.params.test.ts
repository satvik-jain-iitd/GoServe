import { test } from "node:test";
import assert from "node:assert/strict";
import { CONFIDENCE_TABLE_PARAMS, SEAT_GATE_PARAMS, SEAT_GUARD_PARAMS, SHADOW_PARAMS } from "./seat.params";

test("the shadow call numbers are the web numbers (decide_result.js)", () => {
  assert.deepEqual({ ...SHADOW_PARAMS }, { version: "shadow_call@1", maxMs: 1500, minConfidence: 0.7 });
});

test("the guard pauses after 3 failures for 10 minutes", () => {
  assert.deepEqual({ ...SEAT_GUARD_PARAMS }, { version: "seat_guard@1", failStreak: 3, pauseMin: 10 });
});

test("the gate numbers are the first guesses", () => {
  assert.deepEqual({ ...SEAT_GATE_PARAMS }, { version: "seat_gate@1", minJudged: 200, minDays: 14, minWinPer100: 60, minAnsweredPer100: 95 });
  assert.deepEqual({ ...CONFIDENCE_TABLE_PARAMS }, { version: "confidence_table@1", minPerRow: 5 });
});

test("every seat params version has the agreed form and is frozen", () => {
  for (const p of [SHADOW_PARAMS, SEAT_GUARD_PARAMS, SEAT_GATE_PARAMS, CONFIDENCE_TABLE_PARAMS]) {
    assert.match(p.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
    assert.equal(Object.isFrozen(p), true);
  }
});
