import { test } from "node:test";
import assert from "node:assert/strict";
import { scorecardOf } from "./scorecard";
import type { DecisionLine } from "./diary";
import type { LineScore } from "./scoreGuess";

const q = { kind: "ready_time" as const, kitchenId: "k1", from: "2026-12-01", to: "2026-12-07" };
/** The score of each line rides on its outcome, so the test picks the score directly. */
const line = (i: number, o: { at?: string; kitchenId?: string; kind?: DecisionLine["kind"]; shadow?: boolean; score?: LineScore } = {}): DecisionLine => ({
  id: `d${i}`, kind: o.kind ?? "ready_time", kitchenId: o.kitchenId ?? "k1", at: o.at ?? `2026-12-0${1 + (i % 7)}T12:00:00+05:30`,
  seen: {}, ruleVersion: "r@1", chose: {},
  ...(o.shadow === false ? {} : { shadow: { adviser: "fake", version: "1", chose: { status: "ok" }, ms: 100 } }),
  outcome: { score: o.score ?? (o.shadow === false ? { result: "no_shadow" } : { result: "waiting" }) },
});
const score = (l: DecisionLine) => l.outcome?.score as LineScore;
const judged = (winner: "rule" | "adviser" | "tie"): LineScore => ({ result: "judged", winner });

const ten = () => [
  ...[0, 1, 2, 3].map((i) => line(i, { score: judged("adviser") })),
  ...[4, 5].map((i) => line(i, { score: judged("rule") })),
  line(6, { score: judged("tie") }),
  line(7, { score: { result: "waiting" } }),
  line(8, { shadow: false }),
  line(9, { shadow: false }),
];

test("decisions and answered are counted", () => {
  const c = scorecardOf(ten(), q, score);
  assert.equal(c.decisions, 10);
  assert.equal(c.answered, 8);
  assert.equal(c.adviser, "fake@1");
});

test("who was closer is counted, and waiting is not judged", () => {
  const c = scorecardOf(ten(), q, score);
  assert.deepEqual([c.adviserCloser, c.ruleCloser, c.tie, c.waiting, c.judged], [4, 2, 1, 1, 7]);
});

test("a choice card never names a winner", () => {
  const lines = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => line(i, { kind: "rider_choice", score: { result: i < 6 ? "same" : "differ", ...(i < 6 ? {} : { winner: "not_known" }) } }));
  const c = scorecardOf(lines, { ...q, kind: "rider_choice" }, score);
  assert.equal(c.same, 6);
  assert.equal(c.differ, 2);
  assert.deepEqual([c.adviserCloser, c.ruleCloser, c.tie], ["not_known", "not_known", "not_known"]);
});

test("other kitchens and other days are left out", () => {
  const lines = [
    line(0, { at: "2026-12-07T23:30:00+05:30", score: judged("adviser") }),
    line(1, { kitchenId: "k2", score: judged("adviser") }),
    line(2, { at: "2026-12-08T10:00:00+05:30", score: judged("adviser") }),
    line(3, { at: "2026-11-30T23:59:00+05:30", score: judged("adviser") }),
    line(4, { kind: "promise", score: judged("adviser") }),
  ];
  const c = scorecardOf(lines, q, score);
  assert.equal(c.decisions, 1);
  assert.equal(c.adviserCloser, 1);
});

test("days counts India days with an answer", () => {
  const lines = [
    line(0, { at: "2026-12-01T10:00:00+05:30" }), line(1, { at: "2026-12-01T20:00:00+05:30" }),
    line(2, { at: "2026-12-02T10:00:00+05:30" }), line(3, { at: "2026-12-03T10:00:00+05:30" }),
    line(4, { at: "2026-12-04T10:00:00+05:30", shadow: false }),
  ];
  assert.equal(scorecardOf(lines, q, score).days, 3);
});
