// F2-S06: add what happened after, one time only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaryWithOutcome } from "./diaryOutcome";
import { isDiaryRefused, type DecisionLine } from "./diary";

const line: DecisionLine = {
  id: "rider_choice:o-101:2026-12-11T07:10:00.000Z",
  kind: "rider_choice",
  at: "2026-12-11T07:10:00.000Z",
  orderId: "o-101",
  seen: { riders: [{ id: "r2" }] },
  ruleVersion: "rider_fewest_trips@3",
  chose: { riderId: "r2" },
};
const outcome = { readyToPickupMin: 9, late: false };
const AT = "2026-12-11T07:36:00.000Z";

test("the outcome is added and the rest stays", () => {
  assert.deepEqual(diaryWithOutcome(line, outcome, AT), { ...line, outcome, outcomeAt: AT });
});

test("the first line object is not changed", () => {
  diaryWithOutcome(line, outcome, AT);
  assert.equal("outcome" in line, false);
  assert.equal("outcomeAt" in line, false);
});

test("a second outcome is refused", () => {
  const first = diaryWithOutcome(line, outcome, AT);
  assert.ok(!isDiaryRefused(first));
  assert.deepEqual(diaryWithOutcome(first, { late: true }, "2026-12-11T07:40:00.000Z"), { refused: "outcome_already_set" });
  assert.deepEqual(first.outcome, outcome);
});

test("an outcome before the decision is refused, and so is a time that is not ISO", () => {
  assert.deepEqual(diaryWithOutcome(line, outcome, "2026-12-11T07:05:00.000Z"), { refused: "outcome_before_decision" });
  assert.deepEqual(diaryWithOutcome(line, outcome, "11 Dec, 12:40"), { refused: "at_not_iso" });
});
