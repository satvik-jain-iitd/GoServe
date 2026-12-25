// 9-S03: totals per pin, and hide a pin with fewer than 3 people.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEXT_KITCHEN_PARAMS } from "./nextKitchen.params";
import type { NextKitchenPinDay } from "./nextKitchenPinDays";
import { nextKitchenPinShow, nextKitchenPins } from "./nextKitchenPins";

const P = { ...NEXT_KITCHEN_PARAMS, version: "next_kitchen@0" };
const d = (pin: string, day: string, lookedNotAsked: number, askers: number): NextKitchenPinDay => ({ pin, day, lookedNotAsked, askers });
const ROWS = [d("800014", "2026-12-11", 1, 1), d("800013", "2026-12-10", 1, 1), d("800013", "2026-12-11", 1, 0)];

test("a small pin shows no counts", () => {
  const small = nextKitchenPins(ROWS, P).find((p) => p.pin === "800014")!;
  assert.equal(small.hidden, true);
  assert.deepEqual(nextKitchenPinShow(small), { pin: "800014", hidden: "fewer than 3" });
});

test("a pin at the floor shows its counts, and pins sort by lookers", () => {
  const pins = nextKitchenPins(ROWS, P);
  assert.deepEqual(pins.map((p) => p.pin), ["800013", "800014"]);
  assert.deepEqual(nextKitchenPinShow(pins[0]), { pin: "800013", lookers: 3, askers: 1, lookedNotAsked: 2 });
});

test("only the pin and the counts", () => {
  for (const p of nextKitchenPins(ROWS, P)) for (const k of Object.keys(nextKitchenPinShow(p))) assert.ok(["pin", "lookers", "askers", "lookedNotAsked", "hidden"].includes(k), k);
});

test("the floor is a param", () => {
  assert.equal(nextKitchenPins(ROWS, { ...P, privacyFloor: 5 }).find((p) => p.pin === "800013")!.hidden, true);
});
