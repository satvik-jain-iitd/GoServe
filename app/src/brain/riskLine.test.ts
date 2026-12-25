// A6-S07: one diary line for each risk check (shadow), and its outcome once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isDiaryRefused, type DecisionLine } from "./diary";
import { diaryCheck } from "./diaryCheck";
import { diaryGuard } from "./diaryGuard";
import { riskLineOf, riskLineWithLabel } from "./riskLine";
import type { RiskSeen } from "./riskSignals";

const NOW = "2026-12-12T13:05:00+05:30";
const seen: RiskSeen = { now: NOW, pastDelivered: 0, pastRefused: 0, pastNotHome: 0, pastMoneyNotCollected: 0, ordersLast60Min: 0, billRs: 650, firstOrder: true, placedHour: 13 };
const make = () => riskLineOf({ id: "d1", orderId: "o1", kitchenId: "k1", seen, decision: { chose: { level: "check", reasons: ["big_first_bill"] }, ruleVersion: "risk_rule@1" }, action: { action: "none", wouldBe: "kitchen_calls_first" } }) as DecisionLine;

test("a line of kind risk", () => {
  const l = make();
  assert.deepEqual([l.kind, l.at, l.orderId, l.kitchenId, l.ruleVersion], ["risk", NOW, "o1", "k1", "risk_rule@1"]);
  assert.deepEqual(l.chose, { level: "check", reasons: ["big_first_bill"], action: "none", wouldBe: "kitchen_calls_first" });
  assert.deepEqual(l.seen, seen);
});

test("it passes the F2 checks", () => {
  assert.deepEqual(diaryCheck(make()), []);
  assert.deepEqual(diaryGuard(make()), []);
});

test("the outcome once", () => {
  const once = riskLineWithLabel(make(), { label: "bad", cause: "refused_at_door" }, "2026-12-12T14:00:00+05:30");
  assert.ok(!isDiaryRefused(once));
  assert.deepEqual((once as DecisionLine).outcome, { label: "bad", cause: "refused_at_door" });
  assert.equal(isDiaryRefused(riskLineWithLabel(once as DecisionLine, { label: "good", cause: null }, "2026-12-12T15:00:00+05:30")), true);
});
