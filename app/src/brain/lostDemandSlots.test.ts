import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandSlots } from "./lostDemandSlots";
import type { LostDemandMarked } from "./lostDemandRecovered";

const at = (hms: string) => `2026-12-14T${hms.length === 5 ? `${hms}:00` : hms}+05:30`;
let n = 0;
const line = (hm: string, o: Partial<LostDemandMarked> = {}): LostDemandMarked => ({
  id: `x${n++}`, kind: "sold_out", stage: "place", kitchenId: "k1", dishes: [{ id: "veg-thali", qty: 1 }], pin: null, at: at(hm), who: `w${n}`,
  kitchenRecovered: false, dishRecovered: false, ...o,
});
const row = (o: object) => ({ kitchenId: "k1", slot: "2026-12-14T13", kind: "sold_out", dishId: "veg-thali", looks: 0, refused: 0, lost: 0, ...o });

test("three lost in one slot", () => {
  assert.deepEqual(lostDemandSlots([line("13:12"), line("13:20"), line("13:28")]), [row({ refused: 3, lost: 3 })]);
});

test("a recovered dish is not lost", () => {
  assert.deepEqual(lostDemandSlots([line("13:12"), line("13:20", { kitchenRecovered: true, dishRecovered: true }), line("13:28")]), [row({ refused: 3, lost: 2 })]);
});

test("looks and refusals stay apart", () => {
  const closed = { kind: "kitchen_closed" as const, dishes: [] };
  assert.deepEqual(lostDemandSlots([line("13:05", { ...closed, stage: "look" }), line("13:10", closed)]), [row({ kind: "kitchen_closed", dishId: null, looks: 1, refused: 1, lost: 1 })]);
});

test("the hour edge", () => {
  assert.deepEqual(lostDemandSlots([line("14:00:00")]).map((r) => r.slot), ["2026-12-14T14"]);
});

test("a line with two dishes counts once in each dish row, sorted by slot, kitchen, kind and dish", () => {
  const r = lostDemandSlots([line("13:10", { dishes: [{ id: "veg-thali", qty: 1 }, { id: "dal", qty: 2 }] }), line("12:10")]);
  assert.deepEqual(r, [row({ slot: "2026-12-14T12", refused: 1, lost: 1 }), row({ dishId: "dal", refused: 1, lost: 1 }), row({ refused: 1, lost: 1 })]);
});

test("a kitchen_closed line is lost unless kitchenRecovered", () => {
  const closed = { kind: "kitchen_closed" as const, dishes: [] };
  assert.deepEqual(lostDemandSlots([line("13:10", closed), line("13:11", { ...closed, kitchenRecovered: true })])[0].lost, 1);
  assert.deepEqual(lostDemandSlots([line("13:10", { kitchenRecovered: true })])[0].lost, 1);
});
