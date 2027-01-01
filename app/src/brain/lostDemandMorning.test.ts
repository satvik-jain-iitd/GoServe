import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandMorning } from "./lostDemandMorning";
import type { LostDemandMarked } from "./lostDemandRecovered";
import type { LostDemandKind, LostDemandStage } from "./lostDemand";

const at = (hm: string) => `2026-12-14T${hm}:00+05:30`;
let n = 0;
const line = (kind: LostDemandKind, hm = "13:30", stage: LostDemandStage = "place", dish = "veg-thali"): LostDemandMarked => ({
  id: `x${n++}`, kind, stage, kitchenId: kind === "not_served" ? null : "k1", dishes: kind === "sold_out" ? [{ id: dish, qty: 1 }] : [], pin: null, at: at(hm), who: `w${n}`,
  kitchenRecovered: false, dishRecovered: false,
});
const SOLD = ["13:15", "13:25", "13:40", "13:50"].map((hm) => line("sold_out", hm));
const DAY = [...SOLD, line("kitchen_closed"), line("kitchen_closed"), line("not_served")];
const NAMES = { "veg-thali": "Veg thali" };

test("the count line", () => {
  assert.equal(lostDemandMorning({ lines: DAY, dishNames: NAMES, soldOutFrom: {} })[0], "7 orders we could not take: 4 sold out, 2 closed, 1 outside the area.");
});

test("the dish line", () => {
  assert.deepEqual(lostDemandMorning({ lines: DAY, dishNames: NAMES, soldOutFrom: { "veg-thali": at("13:10") } }), [
    "7 orders we could not take: 4 sold out, 2 closed, 1 outside the area.",
    "Veg thali ran out at 1:10 pm. 4 people asked after that.",
  ]);
});

test("nothing lost", () => {
  assert.deepEqual(lostDemandMorning({ lines: [], dishNames: {}, soldOutFrom: {} }), ["No order was turned away."]);
  assert.deepEqual(lostDemandMorning({ lines: [line("sold_out", "13:10", "look")], dishNames: {}, soldOutFrom: {} }), ["No order was turned away."]);
});

test("not recorded yet", () => {
  assert.deepEqual(lostDemandMorning({ lines: null, dishNames: {}, soldOutFrom: {} }), ["Lost demand is not recorded yet."]);
});

test("no window, no second line; a dish with no name uses its id; one person is one person", () => {
  assert.equal(lostDemandMorning({ lines: DAY, dishNames: NAMES, soldOutFrom: {} }).length, 1);
  assert.equal(lostDemandMorning({ lines: [line("sold_out", "12:05", "place", "dal")], dishNames: {}, soldOutFrom: { dal: at("12:00") } })[1], "dal ran out at 12:00 pm. 1 person asked after that.");
});

test("looks are not counted", () => {
  const lines = [line("sold_out", "13:10", "look"), line("sold_out", "13:11", "ask"), line("sold_out", "13:12")];
  assert.equal(lostDemandMorning({ lines, dishNames: {}, soldOutFrom: {} })[0], "1 order we could not take: 1 sold out.");
});
