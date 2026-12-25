import { test } from "node:test";
import assert from "node:assert/strict";
import { READY_TIME_GOLDEN, type ReadyTimeGoldenKitchen } from "./golden/readyTime.golden";
import { READY_TIME_PARAMS as P } from "./readyTime.params";
import { readyTimeReplay } from "./readyTimeReplay";
import { readyTimeScore } from "./readyTimeScore";

const [A, B] = READY_TIME_GOLDEN.kitchens;
const replay = (k: ReadyTimeGoldenKitchen) => readyTimeReplay(k.orders, k.kitchenId, k.fixedPrepMin, P);
const ruleScore = (k: ReadyTimeGoldenKitchen) => readyTimeScore(replay(k).map((r) => r.ruleResult), P);
const firstGuess = (k: ReadyTimeGoldenKitchen) => { const i = replay(k).findIndex((r) => r.median !== null); return i < 0 ? null : i + 1; };
const run = () => Object.fromEntries(READY_TIME_GOLDEN.kitchens.map((k) => [k.kitchenId, { rule: ruleScore(k), medianGuessFrom: firstGuess(k) }]));
const min = (a: string, b: string | null) => (b === null ? null : (Date.parse(b) - Date.parse(a)) / 60_000);

test("the golden set has 40 made-up orders in two kitchens", () => {
  assert.equal(A.orders.length, 34);
  assert.equal(B.orders.length, 6);
  assert.ok(READY_TIME_GOLDEN.kitchens.every((k) => k.madeUp === true));
  assert.deepEqual([A.fixedPrepMin, B.fixedPrepMin], [15, 20]);
  assert.equal(min(A.orders[31].acceptedAt, A.orders[31].readyAt), 1 / 3);
  assert.equal(min(A.orders[32].acceptedAt, A.orders[32].readyAt), 105);
  assert.equal(A.orders[33].readyAt, null);
  assert.equal(min(A.orders[33].acceptedAt, A.orders[33].cancelledAt), 4);
  assert.deepEqual(B.orders.map((o) => min(o.acceptedAt, o.readyAt)), [25, 25, 26, 24, 31, 25]);
  assert.ok(A.orders.slice(0, 31).every((o) => min(o.acceptedAt, o.readyAt) === 12));
});

test("kitchen A: the rule misses by 3.0, three taps dropped", () => {
  const s = ruleScore(A);
  assert.deepEqual({ n: s.n, dropped: s.dropped, maeMin: s.maeMin, biasMin: s.biasMin, trusted: s.trusted }, { n: 31, dropped: 3, maeMin: 3, biasMin: -3, trusted: true });
});

test("kitchen B: the rule misses by 6.0 and is late a third of the time", () => {
  const s = ruleScore(B);
  assert.equal(s.n, 6);
  assert.equal(s.maeMin, 6);
  assert.equal(Math.round(s.lateShare! * 100) / 100, 0.33);
});

test("the median speaks only from order 31 in kitchen A and never in kitchen B", () => {
  const a = replay(A);
  assert.ok(a.slice(0, 30).every((r) => r.median === null));
  assert.deepEqual(a.slice(30).map((r) => r.median?.readyMin), [12, 12, 12, 12]);
  assert.ok(replay(B).every((r) => r.median === null));
});

test("the golden run is the same twice and equals the stored answers", () => {
  assert.deepEqual(run(), run());
  assert.deepEqual(run(), READY_TIME_GOLDEN.expect);
});
