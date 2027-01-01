import { test } from "node:test";
import assert from "node:assert/strict";
import { BRIEF_PARAMS, briefParamsCheck } from "./brief.params";

test("the first list holds the planned marks", () => {
  assert.equal(BRIEF_PARAMS.version, "brief@1");
  assert.equal(BRIEF_PARAMS.cleanWatch, 0.95);
  assert.equal(BRIEF_PARAMS.cleanBad, 0.85);
  assert.equal(BRIEF_PARAMS.maxLinesPerPart, 5);
  assert.equal(BRIEF_PARAMS.modelDays, 7);
});

test("promise and diary marks", () => {
  assert.equal(BRIEF_PARAMS.keptWatch, 0.85);
  assert.equal(BRIEF_PARAMS.keptBad, 0.7);
  assert.equal(BRIEF_PARAMS.diaryBad, 0.9);
  assert.deepEqual(BRIEF_PARAMS.scoreFields.rider_choice, ["choice", "riderId"]);
  assert.deepEqual(BRIEF_PARAMS.scoreFields.ready_time, ["guess", "readyMin"]);
  assert.deepEqual(BRIEF_PARAMS.scoreFields.promise, ["guess", "promisedMin"]);
  assert.deepEqual(BRIEF_PARAMS.scoreFields.kitchen_pick, ["choice", "kitchenId"]);
});

test("bad above watch is refused", () => {
  const a = briefParamsCheck({ ...BRIEF_PARAMS, cleanBad: 0.97 });
  assert.equal(a.length, 1);
  assert.match(a[0], /bad must be below watch/);
  const b = briefParamsCheck({ ...BRIEF_PARAMS, keptBad: 0.9 });
  assert.equal(b.length, 1);
  assert.match(b[0], /bad must be below watch/);
});

test("bad equal to watch is refused too", () => {
  assert.equal(briefParamsCheck({ ...BRIEF_PARAMS, cleanBad: 0.95 }).length, 1);
});

test("zero lines per part is refused", () => {
  assert.equal(briefParamsCheck({ ...BRIEF_PARAMS, maxLinesPerPart: 0 }).length, 1);
});

test("the shipped list is fine, frozen and versioned", () => {
  assert.deepEqual(briefParamsCheck(BRIEF_PARAMS), []);
  assert.equal(Object.isFrozen(BRIEF_PARAMS), true);
  assert.match(BRIEF_PARAMS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
});
