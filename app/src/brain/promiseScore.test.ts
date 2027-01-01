import { test } from "node:test";
import assert from "node:assert/strict";
import { promiseScore, type PromiseScoreRow } from "./promiseScore";

const r = (took: number | null, promised = 45, status = "delivered"): PromiseScoreRow => ({ promisedMin: promised, tookMin: took, status });

test("four orders score as written", () => {
  assert.deepEqual(promiseScore([r(30), r(40), r(50), r(45)]), { n: 4, onTimeShare: 0.75, meanEarlyMin: 5, maxLateMin: 5, p90LateMin: 3.5 });
});

test("on the minute is on time, half a minute after is late", () => {
  assert.equal(promiseScore([r(45)])?.onTimeShare, 1);
  assert.equal(promiseScore([r(45.5)])?.onTimeShare, 0);
});

test("a cancelled order is not counted", () => {
  assert.equal(promiseScore([r(30), r(null, 45, "cancelled")])?.n, 1);
  assert.equal(promiseScore([r(30), r(80, 45, "cancelled")])?.n, 1);
});

test("no delivered order gives null", () => {
  assert.equal(promiseScore([]), null);
  assert.equal(promiseScore([r(null, 45, "cancelled")]), null);
  assert.equal(promiseScore([r(null)]), null);
});

test("the slow tail", () => {
  const rows = Array.from({ length: 20 }, (_, i) => r(46 + i));
  assert.deepEqual(promiseScore(rows), { n: 20, onTimeShare: 0, meanEarlyMin: 0, maxLateMin: 20, p90LateMin: 18.1 });
});
