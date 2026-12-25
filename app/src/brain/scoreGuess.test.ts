import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreGuessLine } from "./scoreGuess";
import type { DecisionLine } from "./diary";

const line = (o: Partial<DecisionLine>): DecisionLine => ({ id: "d1", kind: "ready_time", at: "2026-12-01T10:00:00Z", seen: {}, ruleVersion: "ready_time_median@1", chose: { readyMin: 20 }, ...o });
const shadow = (chose: Record<string, unknown>) => ({ adviser: "fake", version: "1", chose, ms: 300 });

test("the closer guess wins", () => {
  const l = line({ shadow: shadow({ readyMin: 26, status: "ok" }), outcome: { readyMin: 27 } });
  assert.deepEqual(scoreGuessLine(l, "readyMin"), { result: "judged", ruleMiss: 7, adviserMiss: 1, winner: "adviser" });
  const r = line({ chose: { readyMin: 26 }, shadow: shadow({ readyMin: 20, status: "ok" }), outcome: { readyMin: 27 } });
  assert.equal(scoreGuessLine(r, "readyMin").winner, "rule");
});

test("equal misses are a tie", () => {
  const l = line({ chose: { readyMin: 25 }, shadow: shadow({ readyMin: 29, status: "ok" }), outcome: { readyMin: 27 } });
  assert.deepEqual(scoreGuessLine(l, "readyMin"), { result: "judged", ruleMiss: 2, adviserMiss: 2, winner: "tie" });
});

test("no outcome yet is waiting", () => {
  const s = scoreGuessLine(line({ shadow: shadow({ readyMin: 26, status: "ok" }) }), "readyMin");
  assert.deepEqual(s, { result: "waiting" });
  assert.equal(s.winner, undefined);
});

test("no shadow is no_shadow; a failed shadow is no_answer", () => {
  assert.deepEqual(scoreGuessLine(line({ outcome: { readyMin: 27 } }), "readyMin"), { result: "no_shadow" });
  assert.deepEqual(scoreGuessLine(line({ shadow: shadow({ status: "timeout" }), outcome: { readyMin: 27 } }), "readyMin"), { result: "no_answer" });
});

test("a decide line is judged on the rule's own answer", () => {
  const l = line({ chose: { readyMin: 26, by: "adviser", ruleChose: { readyMin: 20 } }, shadow: shadow({ readyMin: 26, status: "ok" }), outcome: { readyMin: 27 } });
  assert.deepEqual(scoreGuessLine(l, "readyMin"), { result: "judged", ruleMiss: 7, adviserMiss: 1, winner: "adviser" });
});
