import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimeGate } from "./readyTimeGate";
import { READY_TIME_PARAMS as P } from "./readyTime.params";
import type { ReadyTimeScore } from "./readyTimeScore";

const sc = (o: Partial<ReadyTimeScore> = {}): ReadyTimeScore => ({ n: 212, dropped: 10, maeMin: 6, biasMin: 1, withinShare: 0.5, lateShare: 0.2, trusted: true, ...o });
const rule = sc({ maeMin: 6.0, lateShare: 0.2 });
const HEAD = "HSR test kitchen, 212 orders: fixed minutes missed by 6.0 min, the median by";

test("the median wins when it is 15% better on enough orders", () => {
  assert.deepEqual(readyTimeGate("HSR test kitchen", rule, sc({ maeMin: 5.0, lateShare: 0.18 }), P), {
    pass: true, line: `${HEAD} 5.0 min. The median wins.`,
  });
});

test("5.4 is not 15% better, 5.1 is", () => {
  assert.deepEqual(readyTimeGate("HSR test kitchen", rule, sc({ maeMin: 5.4, lateShare: 0.18 }), P), {
    pass: false, line: `${HEAD} 5.4 min. The median is not 15% better yet.`,
  });
  assert.equal(readyTimeGate("HSR test kitchen", rule, sc({ maeMin: 5.1, lateShare: 0.18 }), P).pass, true);
});

test("too few orders", () => {
  const g = readyTimeGate("HSR test kitchen", rule, sc({ n: 150, maeMin: 4.0, lateShare: 0.18 }), P);
  assert.equal(g.pass, false);
  assert.ok(g.line.endsWith("Too few orders: 150 of 200."), g.line);
});

test("late more often fails", () => {
  const g = readyTimeGate("HSR test kitchen", rule, sc({ maeMin: 4.0, lateShare: 0.3 }), P);
  assert.equal(g.pass, false);
  assert.ok(g.line.endsWith("The median is late more often."), g.line);
});

test("bad taps fail first", () => {
  const g = readyTimeGate("HSR test kitchen", rule, sc({ n: 150, maeMin: 4.0, trusted: false }), P);
  assert.equal(g.pass, false);
  assert.ok(g.line.endsWith("Too many bad Ready taps to judge."), g.line);
  assert.ok(readyTimeGate("HSR test kitchen", sc({ trusted: false }), sc({ maeMin: 4.0 }), P).line.endsWith("Too many bad Ready taps to judge."));
});

test("a score with no rows does not throw", () => {
  const empty = sc({ n: 0, maeMin: null, biasMin: null, withinShare: null, lateShare: null, trusted: false });
  assert.deepEqual(readyTimeGate("Kitchen B", rule, empty, P), { pass: false, line: "Kitchen B: the median has no guess yet." });
});
