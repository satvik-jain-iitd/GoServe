import { test } from "node:test";
import assert from "node:assert/strict";
import type { DecisionLine } from "./diary";
import type { RiskLevel } from "./riskRule";
import { riskWeekOf } from "./riskWeek";

let n = 0;
const line = (level: RiskLevel, label: "bad" | "good" | null, kind: DecisionLine["kind"] = "risk"): DecisionLine => ({
  id: `l${++n}`, kind, at: "2026-12-11T12:00:00+05:30", seen: {}, ruleVersion: "risk_rule@1", chose: { level, reasons: [] },
  ...(label ? { outcome: { label, cause: null }, outcomeAt: "2026-12-11T13:00:00+05:30" } : {}),
});
const times = (k: number, f: () => DecisionLine) => Array.from({ length: k }, f);
// 120 low, 15 check, 5 high; 4 bad of which 3 flagged (2 high, 1 check); the rest good.
const WEEK = [
  ...times(2, () => line("high", "bad")), ...times(3, () => line("high", "good")),
  line("check", "bad"), ...times(14, () => line("check", "good")),
  line("low", "bad"), ...times(119, () => line("low", "good")),
];

test("the week line: 140 checks, 20 flagged, 4 bad, 3 caught, 17 good orders flagged", () => {
  const got = riskWeekOf(WEEK);
  assert.deepEqual([got.checks, got.low, got.check, got.high, got.flagged, got.bad, got.caught, got.goodStopped], [140, 120, 15, 5, 20, 4, 3, 17]);
  assert.equal(got.text, "140 checks, 20 flagged, 4 bad, 3 caught, 17 good orders flagged.");
});

test("a week with no bad order says too few cases to judge", () => {
  const got = riskWeekOf(times(50, () => line("low", "good")));
  assert.equal(got.bad, 0);
  assert.match(got.text, /0 bad.*too few cases to judge\.$/);
});

test("the order of the lines does not matter", () => {
  assert.deepEqual(riskWeekOf([...WEEK].reverse()), riskWeekOf(WEEK));
});

test("other kinds are left out, and a risk line with no outcome is waiting", () => {
  const got = riskWeekOf([...WEEK, line("high", "bad", "promise"), line("check", null)]);
  assert.equal(got.checks, 141);
  assert.equal(got.waiting, 1);
  assert.deepEqual([got.bad, got.caught, got.goodStopped], [4, 3, 17]);
});
