import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimeScore } from "./readyTimeScore";
import { READY_TIME_PARAMS as P } from "./readyTime.params";
import type { ReadyTimeResult } from "./readyTimeResult";

const r = (miss: number): ReadyTimeResult => ({ prepMinutes: 15 + miss, missMinutes: miss, usable: true, why: null });
const bad = (): ReadyTimeResult => ({ prepMinutes: 1 / 3, missMinutes: null, usable: false, why: "too_short" });
const four = () => [r(2), r(-1), r(6), r(-3)];

test("the average miss and the lean are in minutes", () => {
  const s = readyTimeScore(four(), P);
  assert.equal(s.maeMin, 3);
  assert.equal(s.biasMin, 1);
});

test("inside 3 minutes and more than 5 late are counted apart", () => {
  const s = readyTimeScore(four(), P);
  assert.equal(s.withinShare, 0.75);
  assert.equal(s.lateShare, 0.25);
});

test("one bad tap in five is still trusted", () => {
  const s = readyTimeScore([...four(), bad()], P);
  assert.equal(s.n, 4);
  assert.equal(s.dropped, 1);
  assert.equal(s.trusted, true);
});

test("half bad taps is not trusted", () => {
  assert.equal(readyTimeScore([r(1), r(2), bad(), bad()], P).trusted, false);
});

test("no rows is no score, not a zero", () => {
  assert.deepEqual(readyTimeScore([], P), { n: 0, dropped: 0, maeMin: null, biasMin: null, withinShare: null, lateShare: null, trusted: false });
});
