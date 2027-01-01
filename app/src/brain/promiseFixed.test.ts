import { test } from "node:test";
import assert from "node:assert/strict";
import { PROMISE_PARAMS } from "./promise.params";
import { promiseFixed, promiseAt } from "./promiseFixed";

test("the fixed rule promises 45 minutes (web orders_set_promise)", () => {
  assert.deepEqual(promiseFixed({ now: "2026-12-11T07:30:00.000Z" }, PROMISE_PARAMS), {
    chose: { promisedMin: 45, promisedAt: "2026-12-11T08:15:00.000Z" }, ruleVersion: "promise_fixed@1",
  });
});

test("a new number makes a new version", () => {
  const r = promiseFixed({ now: "2026-12-11T07:30:00.000Z" }, { ...PROMISE_PARAMS, fixedMin: 40, version: "promise@2" });
  assert.equal(r?.chose.promisedMin, 40);
  assert.equal(r?.chose.promisedAt, "2026-12-11T08:10:00.000Z");
  assert.equal(r?.ruleVersion, "promise_fixed@2");
});

test("a bad time gives null", () => {
  assert.doesNotThrow(() => promiseFixed({ now: "yesterday" }, PROMISE_PARAMS));
  assert.equal(promiseFixed({ now: "yesterday" }, PROMISE_PARAMS), null);
});

test("promiseAt adds minutes to a time", () => {
  assert.equal(promiseAt("2026-12-11T07:30:00.000Z", 45), "2026-12-11T08:15:00.000Z");
});
