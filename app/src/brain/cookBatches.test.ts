import { test } from "node:test";
import assert from "node:assert/strict";
import { COOK_PLAN_PARAMS } from "./cookPlan.params";
import { cookBatchesOf, cookNeedOf } from "./cookBatches";

const P = { ...COOK_PLAN_PARAMS, version: "cook_plan_waves@0" };
const dal = { portionsPerBatch: 20, smallestBatch: 10 };

test("34 portions become 40 in 2 batches", () => {
  assert.deepEqual(cookBatchesOf(34, dal, P), { portions: 40, batches: [20, 20], small: false });
});

test("41 portions become 50 in 3 batches", () => {
  assert.deepEqual(cookBatchesOf(41, dal, P), { portions: 50, batches: [20, 20, 10], small: false });
});

test("0 portions become nothing", () => {
  assert.deepEqual(cookBatchesOf(0, dal, P), { portions: 0, batches: [], small: false });
  assert.deepEqual(cookBatchesOf(Number.NaN, dal, P), { portions: 0, batches: [], small: false });
  assert.deepEqual(cookBatchesOf(-3, dal, P), { portions: 0, batches: [], small: false });
});

test("2 portions become one smallest batch, marked small", () => {
  assert.deepEqual(cookBatchesOf(2, dal, P), { portions: 10, batches: [10], small: true });
});

test("a float edge does not add a batch", () => {
  assert.deepEqual(cookBatchesOf(30, { portionsPerBatch: 11, smallestBatch: 11 }, P), { portions: 33, batches: [11, 11, 11], small: false });
});

test("cookNeedOf keeps the float edge out", () => {
  assert.equal(cookNeedOf(110, P), 121);
  assert.equal(cookNeedOf(34, P), 38);
  assert.equal(cookNeedOf(0, P), 0);
  assert.equal(cookNeedOf(Number.POSITIVE_INFINITY, P), 0);
});

test("a card with no batch size gives no batches", () => {
  assert.deepEqual(cookBatchesOf(34, { portionsPerBatch: null, smallestBatch: 10 }, P), { portions: 0, batches: [], small: false });
});
