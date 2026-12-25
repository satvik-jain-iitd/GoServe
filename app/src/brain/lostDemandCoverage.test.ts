import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandCoverage } from "./lostDemandCoverage";
import type { LostDemandKind, LostDemandLine, LostDemandStage } from "./lostDemand";

const codes = (n: number, code: string) => Array.from({ length: n }, () => code);
let n = 0;
const lines = (k: number, kind: LostDemandKind, stage: LostDemandStage = "place"): LostDemandLine[] =>
  Array.from({ length: k }, () => ({ id: `x${n++}`, kind, stage, kitchenId: "k1", dishes: kind === "sold_out" ? [{ id: "veg-thali", qty: 1 }] : [], pin: null, at: "2026-12-14T13:10:00+05:30" }));
const DAY = [...codes(12, "sold_out"), ...codes(5, "kitchen_closed"), ...codes(3, "not_served")];

test("19 of 20 is 0.95", () => {
  const r = lostDemandCoverage(DAY, [...lines(12, "sold_out"), ...lines(5, "kitchen_closed", "bill"), ...lines(2, "not_served")]);
  assert.equal(r.score, 0.95);
  assert.deepEqual(r.missing, []);
});

test("no lines at all", () => {
  const r = lostDemandCoverage(DAY, []);
  assert.equal(r.score, 0);
  assert.deepEqual(r.missing, ["sold_out", "kitchen_closed", "not_served"]);
});

test("nothing to check", () => {
  assert.deepEqual(lostDemandCoverage([], lines(3, "sold_out")).score, null);
  assert.deepEqual(lostDemandCoverage(["price_changed"], []).score, null);
});

test("the weak kind is named", () => {
  const r = lostDemandCoverage([...codes(12, "sold_out"), ...codes(5, "kitchen_closed")], [...lines(12, "sold_out"), ...lines(2, "kitchen_closed")]);
  assert.deepEqual(r.weak, { kind: "kitchen_closed", refusals: 5, lines: 2 });
});

test("never above 1, and look and ask lines and fixable codes are not counted", () => {
  const r = lostDemandCoverage([...DAY, "price_changed", "network"], [...lines(14, "sold_out"), ...lines(6, "kitchen_closed"), ...lines(3, "not_served"), ...lines(9, "sold_out", "look"), ...lines(9, "not_served", "ask")]);
  assert.equal(r.score, 1);
  assert.equal(r.weak, null);
  assert.equal(lostDemandCoverage(DAY, lines(20, "sold_out", "ask")).score, 0);
});

test("the kinds list each kind with refusals, in the fixed kind order", () => {
  const r = lostDemandCoverage(["dish_sold_out", "kill_switch"], lines(1, "paused"));
  assert.deepEqual(r.kinds, [{ kind: "sold_out", refusals: 1, lines: 0 }, { kind: "paused", refusals: 1, lines: 1 }]);
});
