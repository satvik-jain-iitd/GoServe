import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreLabelLine } from "./scoreLabel";
import type { DecisionLine } from "./diary";

const line = (rule: boolean, adviser: boolean | null, outcome?: boolean, extra: Partial<DecisionLine> = {}): DecisionLine => ({
  id: "d1", kind: "risk", at: "2026-12-01T10:00:00Z", seen: {}, ruleVersion: "risk_rule@1", chose: { late: rule },
  ...(adviser === null ? {} : { shadow: { adviser: "fake", version: "1", chose: { late: adviser, confidence: 0.82, status: "ok" }, ms: 200 } }),
  ...(outcome === undefined ? {} : { outcome: { late: outcome } }),
  ...extra,
});

test("the right label wins", () => {
  assert.deepEqual(scoreLabelLine(line(false, true, true), "late"), { result: "judged", ruleRight: false, adviserRight: true, winner: "adviser", confidence: 0.82 });
});

test("the rule can win", () => {
  assert.equal(scoreLabelLine(line(false, true, false), "late").winner, "rule");
});

test("both right is a tie", () => {
  const s = scoreLabelLine(line(true, true, true), "late");
  assert.equal(s.ruleRight, true);
  assert.equal(s.adviserRight, true);
  assert.equal(s.winner, "tie");
});

test("both wrong is a tie too", () => {
  assert.equal(scoreLabelLine(line(true, true, false), "late").winner, "tie");
});

test("no outcome yet is waiting", () => {
  assert.deepEqual(scoreLabelLine(line(false, true), "late"), { result: "waiting" });
  assert.deepEqual(scoreLabelLine(line(false, null, true), "late"), { result: "no_shadow" });
  const failed = line(false, true, true);
  failed.shadow!.chose = { status: "timeout" };
  assert.deepEqual(scoreLabelLine(failed, "late"), { result: "no_answer" });
});

test("a decide line is judged on the rule's own label", () => {
  const l = line(true, true, true, { chose: { late: true, by: "adviser", ruleChose: { late: false } } });
  assert.equal(scoreLabelLine(l, "late").winner, "adviser");
});
