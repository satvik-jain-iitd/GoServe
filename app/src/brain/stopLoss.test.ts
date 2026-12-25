// A2-S04: what a stop lost, a thali or a trip.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stopLossOf } from "./stopLoss";

test("before cooking nothing is lost", () => {
  assert.deepEqual(stopLossOf("placed"), { thali: "no", trip: false });
  assert.deepEqual(stopLossOf("accepted"), { thali: "no", trip: false });
});

test("during cooking the thali may go to the next order", () => {
  assert.deepEqual(stopLossOf("preparing"), { thali: "maybe", trip: false });
});

test("ready food is lost", () => {
  assert.deepEqual(stopLossOf("ready"), { thali: "yes", trip: false });
});

test("on the road the food and the trip are lost", () => {
  assert.deepEqual(stopLossOf("out_for_delivery"), { thali: "yes", trip: true });
});

test("no step, no guess", () => {
  assert.equal(stopLossOf(null), null);
});
