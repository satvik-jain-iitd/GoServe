import { test } from "node:test";
import assert from "node:assert/strict";
import { PARAMS_VERSION } from "./params";
import { PROMISE_PARAMS, promiseRuleVersion, promiseParamsCheck, promiseRound } from "./promise.params";

test("version 1 holds the agreed numbers", () => {
  assert.deepEqual({ ...PROMISE_PARAMS }, {
    version: "promise@1", fixedMin: 45, percentile: 80, minOrders: 20, lookbackDays: 14, roundTo: 5, floorMin: 25, capMin: 60,
    bufferMin: 10, speedMPerMin: 333, detour: 1.3, riderWaitMin: 5, stretchMinStraightM: 500, stretchLow: 1.0, stretchHigh: 2.5,
  });
  assert.match(PROMISE_PARAMS.version, PARAMS_VERSION);
  assert.ok(Object.isFrozen(PROMISE_PARAMS));
});

test("a rule version takes the params number", () => {
  assert.equal(promiseRuleVersion("promise_p80", PROMISE_PARAMS), "promise_p80@1");
  assert.equal(promiseRuleVersion("promise_p80", { ...PROMISE_PARAMS, version: "promise@7" }), "promise_p80@7");
});

test("a bad number is named", () => {
  assert.equal(promiseParamsCheck({ ...PROMISE_PARAMS, percentile: 120 }), "percentile");
  assert.equal(promiseParamsCheck({ ...PROMISE_PARAMS, floorMin: 50, capMin: 40 }), "floorMin");
  assert.equal(promiseParamsCheck({ ...PROMISE_PARAMS, roundTo: 0 }), "roundTo");
  assert.equal(promiseParamsCheck({ ...PROMISE_PARAMS, stretchLow: 3 }), "stretchLow");
  assert.equal(promiseParamsCheck({ ...PROMISE_PARAMS, detour: 0.9 }), "detour");
  assert.equal(promiseParamsCheck(PROMISE_PARAMS), null);
});

test("rounding goes up to 5, then floor and cap", () => {
  assert.equal(promiseRound(41.7, PROMISE_PARAMS), 45);
  assert.equal(promiseRound(45, PROMISE_PARAMS), 45);
  assert.equal(promiseRound(12, PROMISE_PARAMS), 25);
  assert.equal(promiseRound(70, PROMISE_PARAMS), 60);
});
