import { test } from "node:test";
import assert from "node:assert/strict";
import { PROMISE_PARAMS } from "./promise.params";
import { promiseStretch, type PromiseRide } from "./promiseStretch";

const good = (n: number): PromiseRide[] => Array.from({ length: n }, () => ({ pathM: 1300, straightM: 1000 }));
const noise: PromiseRide[] = [{ pathM: 600, straightM: 400 }, { pathM: 900, straightM: 1000 }, { pathM: 2600, straightM: 1000 }];

test("the stretch is the median of path over straight", () => {
  assert.equal(promiseStretch(good(20), PROMISE_PARAMS), 1.3);
  assert.equal(promiseStretch([...good(10), ...Array.from({ length: 10 }, () => ({ pathM: 1500, straightM: 1000 }))], PROMISE_PARAMS), 1.4);
});

test("19 usable rides give null", () => {
  assert.equal(promiseStretch(good(19), PROMISE_PARAMS), null);
});

test("noise is skipped", () => {
  assert.equal(promiseStretch([...good(20), ...noise], PROMISE_PARAMS), 1.3);
  assert.equal(promiseStretch([...good(19), ...noise], PROMISE_PARAMS), null);
});

test("a ride with a missing number is skipped", () => {
  assert.equal(promiseStretch([...good(19), { pathM: null, straightM: 1000 }, { pathM: 1300, straightM: null }], PROMISE_PARAMS), null);
});
