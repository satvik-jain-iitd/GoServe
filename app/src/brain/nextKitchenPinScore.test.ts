// 9-S04: the demand score of one pin, newer counts more.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEXT_KITCHEN_PARAMS } from "./nextKitchen.params";
import type { NextKitchenPinDay } from "./nextKitchenPinDays";
import { nextKitchenPinScore } from "./nextKitchenPinScore";

const P = { ...NEXT_KITCHEN_PARAMS, version: "next_kitchen@0" };
const NOW = "2026-12-11T10:00:00+05:30";
const d = (day: string, lookedNotAsked: number, askers: number): NextKitchenPinDay => ({ pin: "800013", day, lookedNotAsked, askers });

test("an ask weighs 3 and a look 1", () => {
  assert.equal(nextKitchenPinScore([d("2026-12-11", 2, 1)], NOW, P), 5);
});

test("a 30 day old ask is worth half", () => {
  assert.equal(nextKitchenPinScore([d("2026-11-11", 0, 1)], NOW, P), 1.5);
});

test("older than the look-back adds nothing", () => {
  assert.equal(nextKitchenPinScore([d("2026-10-11", 0, 1)], NOW, P), 0);
  assert.equal(nextKitchenPinScore([d("2026-10-12", 0, 1)], NOW, P), 0.75);
});

test("a future day counts as today", () => {
  assert.equal(nextKitchenPinScore([d("2026-12-12", 0, 1)], NOW, P), 3);
});

test("the same input gives the same score", () => {
  const rows = [d("2026-12-11", 2, 1), d("2026-11-20", 1, 2)];
  assert.deepEqual(nextKitchenPinScore(rows, NOW, P), nextKitchenPinScore(rows, NOW, P));
});
