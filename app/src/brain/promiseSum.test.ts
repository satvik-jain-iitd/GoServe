import { test } from "node:test";
import assert from "node:assert/strict";
import { PROMISE_PARAMS } from "./promise.params";
import { promiseSum, promiseSumMin, type PromiseSumSeen } from "./promiseSum";

const seen = (x: Partial<PromiseSumSeen> = {}): PromiseSumSeen => ({
  now: "2026-12-11T07:30:00.000Z", kitchenId: "k1", cookGuessMin: null, fixedPrepMin: 15, straightM: 3000, stretch: null, ...x,
});
const min = (x: Partial<PromiseSumSeen>) => promiseSum(seen(x), PROMISE_PARAMS).chose.promisedMin;
const sum1 = (x: Partial<PromiseSumSeen>) => Math.round((promiseSumMin(seen(x), PROMISE_PARAMS) as number) * 10) / 10;

test("a far order adds up to 45", () => {
  assert.equal(sum1({}), 41.7);
  assert.deepEqual(promiseSum(seen(), PROMISE_PARAMS), { chose: { promisedMin: 45, promisedAt: "2026-12-11T08:15:00.000Z" }, ruleVersion: "promise_sum@1" });
});

test("a near order gets a shorter promise", () => {
  assert.equal(sum1({ straightM: 1000 }), 33.9);
  assert.equal(min({ straightM: 1000 }), 35);
  assert.equal(sum1({ straightM: 5000, stretch: 1.5 }), 52.5);
  assert.equal(min({ straightM: 5000, stretch: 1.5 }), 55);
});

test("the guessed cook time wins over the fixed one", () => {
  assert.equal(min({ cookGuessMin: 12, fixedPrepMin: 20 }), 40);
  assert.equal(min({ cookGuessMin: null, fixedPrepMin: 20 }), 50);
});

test("no metres falls back to the fixed 45", () => {
  for (const straightM of [null, 0]) {
    assert.deepEqual(promiseSum(seen({ straightM }), PROMISE_PARAMS), { chose: { promisedMin: 45, promisedAt: "2026-12-11T08:15:00.000Z" }, ruleVersion: "promise_sum_fallback@1" });
  }
  assert.equal(promiseSumMin(seen({ straightM: null }), PROMISE_PARAMS), null);
});

test("seen holds no place", () => {
  assert.ok(Object.keys(seen()).every((k) => !/lat|lng|address|phone/i.test(k)));
});
