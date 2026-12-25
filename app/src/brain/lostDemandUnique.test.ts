import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandUnique } from "./lostDemandUnique";
import { LOST_DEMAND_PARAMS } from "./lostDemand.params";
import type { LostDemandLine } from "./lostDemand";

const P = { ...LOST_DEMAND_PARAMS, sameAskMin: 30, version: "lost_demand@0" };
const at = (hm: string) => `2026-12-14T${hm}:00+05:30`;
let n = 0;
const line = (hm: string, o: Partial<LostDemandLine> = {}): LostDemandLine =>
  ({ id: `x${n++}`, kind: "sold_out", stage: "place", kitchenId: "k1", dishes: [{ id: "veg-thali", qty: 1 }], pin: "560102", at: at(hm), who: "w1", ...o });

test("four taps are one lost order", () => {
  const a = line("13:10"), b = line("13:11", { dishes: [{ id: "veg-thali", qty: 2 }] }), c = line("13:14", { dishes: [{ id: "veg-thali", qty: 2 }] });
  assert.deepEqual(lostDemandUnique([c, a, b], P), [{ ...a, dishes: [{ id: "veg-thali", qty: 2 }] }]);
});

test("the same person later in the day counts again", () => {
  assert.equal(lostDemandUnique([line("13:10"), line("19:40")], P).length, 2);
});

test("two people are two lines", () => {
  assert.equal(lostDemandUnique([line("13:10"), line("13:11", { who: "w2" })], P).length, 2);
});

test("a look and a refusal merge into the stronger stage", () => {
  const r = lostDemandUnique([line("13:10"), line("13:05", { stage: "look" })], P);
  assert.equal(r.length, 1);
  assert.equal(r[0].stage, "place");
  assert.equal(r[0].at, at("13:05"));
});

test("a line with no who is never merged", () => {
  const { who: _, ...noWho } = line("13:10");
  assert.equal(lostDemandUnique([noWho, { ...noWho, id: "y" }], P).length, 2);
});

test("dishes of the taps are joined by id, the input is not changed, and the answer is sorted by time", () => {
  const a = line("13:10"), b = line("13:12", { dishes: [{ id: "dal", qty: 1 }] }), c = line("12:00", { kitchenId: "k2" });
  const r = lostDemandUnique([a, b, c], P);
  assert.deepEqual(r.map((l) => l.at), [at("12:00"), at("13:10")]);
  assert.deepEqual(r[1].dishes, [{ id: "veg-thali", qty: 1 }, { id: "dal", qty: 1 }]);
  assert.deepEqual(a.dishes, [{ id: "veg-thali", qty: 1 }]);
});
