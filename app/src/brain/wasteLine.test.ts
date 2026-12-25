import { test } from "node:test";
import assert from "node:assert/strict";
import { WASTE_FATES, wasteLineProblem, type WasteLine } from "./wasteLine";

const line = (o: Partial<WasteLine> = {}): WasteLine => ({
  kitchenId: "k1", day: "2026-12-03", slot: "day", dishId: "d-dal", dishName: "Dal Tadka", cooked: 40, left: 6, went: "thrown", ...o,
});

test("the four fates, in order", () => {
  assert.deepEqual(WASTE_FATES, ["thrown", "staff_meal", "given_away", "kept"]);
});

test("a count that adds up has no problem", () => {
  assert.equal(wasteLineProblem(line()), null);
});

test("left over more than was there is refused", () => {
  assert.equal(wasteLineProblem(line({ left: 46 })), "Left cannot be more than cooked.");
  assert.equal(wasteLineProblem(line({ left: 46 }), 4), "Left cannot be more than cooked plus 4 kept from yesterday.");
  assert.equal(wasteLineProblem(line({ left: 44 }), 4), null);
});

test("plates are whole and 0 or more", () => {
  const msg = "Cooked and left must be whole plates, 0 or more.";
  assert.equal(wasteLineProblem(line({ cooked: 12.5 })), msg);
  assert.equal(wasteLineProblem(line({ cooked: -3 })), msg);
  assert.equal(wasteLineProblem(line({ left: -1 })), msg);
  assert.equal(wasteLineProblem(line(), 1.5), msg);
});

test("a left-over needs a place it went", () => {
  assert.equal(wasteLineProblem(line({ went: null })), "Pick where the left-over went.");
  assert.equal(wasteLineProblem(line({ left: 0, went: null })), null);
});

test("an unknown fate is refused", () => {
  assert.equal(wasteLineProblem(line({ went: "binned" as never })), "Pick where the left-over went.");
});
