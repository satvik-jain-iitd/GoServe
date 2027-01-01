import { test } from "node:test";
import assert from "node:assert/strict";
import { PROMISE_GOLDEN } from "./golden/promise.golden";
import { PROMISE_PARAMS } from "./promise.params";
import { promiseFixed } from "./promiseFixed";
import { promiseP80 } from "./promiseP80";
import { promiseSum } from "./promiseSum";
import { istHourOf } from "./time";

test("the near and far cases are made up", () => {
  assert.ok(PROMISE_GOLDEN.length >= 20);
  assert.ok(PROMISE_GOLDEN.every((c) => c.madeUp === true));
  const near = PROMISE_GOLDEN.filter((c) => c.group === "near"), far = PROMISE_GOLDEN.filter((c) => c.group === "far");
  assert.equal(near.length, 10);
  assert.equal(far.length, 10);
  assert.ok(near.every((c) => (c.sum.straightM as number) < 1500));
  assert.ok(far.every((c) => (c.sum.straightM as number) > 4000));
  assert.deepEqual([...new Set(PROMISE_GOLDEN.map((c) => c.p80.kitchenId))].sort(), ["gk1", "gk2"]);
  assert.equal(new Set(PROMISE_GOLDEN.map((c) => c.id)).size, PROMISE_GOLDEN.length);
});

test("every rule gives the written promise", () => {
  for (const c of PROMISE_GOLDEN) {
    assert.equal(promiseFixed({ now: c.p80.now }, PROMISE_PARAMS)?.chose.promisedMin, c.want.fixed, c.id);
    const p80 = promiseP80(c.p80, PROMISE_PARAMS);
    assert.equal(p80.chose.promisedMin, c.want.p80, c.id);
    assert.equal(p80.ruleVersion, c.want.p80Version, c.id);
    assert.equal(promiseSum(c.sum, PROMISE_PARAMS).chose.promisedMin, c.want.sum, c.id);
  }
});

test("no person in the set", () => {
  const keys = (x: unknown): string[] => (x && typeof x === "object" ? Object.entries(x).flatMap(([k, v]) => [k, ...keys(v)]) : []);
  for (const c of PROMISE_GOLDEN) assert.ok(keys(c).every((k) => !/name|phone|address|lat|lng/i.test(k)), c.id);
});

test("the golden set has 30 made-up orders in four groups", () => {
  assert.equal(PROMISE_GOLDEN.length, 30);
  const count = (g: string) => PROMISE_GOLDEN.filter((c) => c.group === g).length;
  assert.deepEqual([count("near"), count("far"), count("rush"), count("thin")], [10, 10, 5, 5]);
});

test("rush cases sit in the lunch hour", () => {
  for (const c of PROMISE_GOLDEN.filter((x) => x.group === "rush")) {
    assert.equal(istHourOf(c.p80.now), 13, c.id);
    assert.ok(c.p80.pastMin.length >= 20 && c.p80.pastMin.every((m) => m >= 40 && m <= 60), c.id);
  }
});

test("thin history falls back", () => {
  for (const c of PROMISE_GOLDEN.filter((x) => x.group === "thin")) {
    assert.ok(c.p80.pastMin.length < 20, c.id);
    assert.equal(c.want.p80, 45, c.id);
    assert.equal(c.want.p80Version, "promise_p80_fallback@1", c.id);
  }
});
