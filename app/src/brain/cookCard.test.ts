// 5-S03: the cook card and its check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkCookCard, type CookCard } from "./cookCard";

const dal: CookCard = { dishId: "d-dal", dishName: "Dal Tadka", mode: "batch", portionsPerBatch: 20, smallestBatch: 10, cookMin: 40, holdMin: 120 };

test("the Dal Tadka card is good", () => {
  assert.deepEqual(checkCookCard(dal), []);
});

test("0 portions a batch is refused", () => {
  assert.deepEqual(checkCookCard({ ...dal, portionsPerBatch: 0 }), ["portionsPerBatch must be 1 or more"]);
});

test("a smallest batch above the batch is refused", () => {
  assert.deepEqual(checkCookCard({ ...dal, smallestBatch: 30 }), ["smallestBatch cannot be more than portionsPerBatch"]);
});

test("a batch dish with hold 0 is refused", () => {
  assert.deepEqual(checkCookCard({ ...dal, holdMin: 0 }), ["a dish that cannot be held is a to order dish"]);
});

test("a to order card needs no batch numbers", () => {
  const roti: CookCard = { dishId: "d-roti", dishName: "Roti", mode: "to_order", portionsPerBatch: null, smallestBatch: null, cookMin: null, holdMin: null };
  assert.deepEqual(checkCookCard(roti), []);
});

test("a batch card with a null cook time names the missing field", () => {
  assert.deepEqual(checkCookCard({ ...dal, cookMin: null }), ["cookMin is missing"]);
});

test("a smallest batch below 1 and a cook time below 0 are refused", () => {
  assert.deepEqual(checkCookCard({ ...dal, smallestBatch: 0 }), ["smallestBatch must be 1 or more"]);
  assert.deepEqual(checkCookCard({ ...dal, cookMin: -1 }), ["cookMin must be 0 or more"]);
});

test("a number that is not whole is refused", () => {
  assert.deepEqual(checkCookCard({ ...dal, portionsPerBatch: 20.5 }), ["portionsPerBatch must be a whole number"]);
});
