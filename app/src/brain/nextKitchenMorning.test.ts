// 9-S11: plain sentences for the morning page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { nextKitchenMorning } from "./nextKitchenMorning";
import type { NextKitchenPinShow } from "./nextKitchenPins";

const PINS: NextKitchenPinShow[] = [{ pin: "800020", lookers: 14, askers: 5, lookedNotAsked: 9 }, { pin: "800026", lookers: 9, askers: 2, lookedNotAsked: 7 }];
const HIDDEN: NextKitchenPinShow[] = [{ pin: "800014", hidden: "fewer than 3" }];

test("the top pin first", () => {
  assert.equal(nextKitchenMorning({ pins: [...HIDDEN, ...PINS], best: null, noCentre: 0 })[0], "Pin 800020: 14 people looked, 5 asked to be told.");
});

test("the best place", () => {
  assert.deepEqual(nextKitchenMorning({ pins: PINS, best: { name: "B", lo: 4.2, hi: 8.6 }, noCentre: 0 }), [
    "Pin 800020: 14 people looked, 5 asked to be told.", "Best next place: B, about 4 to 9 orders a day at first.",
  ]);
  assert.ok(nextKitchenMorning({ pins: [], best: { name: "B", lo: 0.1, hi: 0.4 }, noCentre: 0 }).includes("Best next place: B, less than 1 order a day at first."));
});

test("only small pins", () => {
  assert.deepEqual(nextKitchenMorning({ pins: HIDDEN, best: null, noCentre: 0 }), ["Not enough people outside our area yet."]);
});

test("no centre", () => {
  assert.ok(nextKitchenMorning({ pins: PINS, best: null, noCentre: 2 }).includes("2 pins have no centre yet, so they are not scored."));
  assert.ok(nextKitchenMorning({ pins: PINS, best: null, noCentre: 1 }).includes("1 pin has no centre yet, so it is not scored."));
});

test("nothing personal", () => {
  for (const s of nextKitchenMorning({ pins: PINS, best: { name: "B", lo: 4.2, hi: 8.6 }, noCentre: 2 })) assert.doesNotMatch(s, /\d{10}|\d+\.\d{3,}/);
});
