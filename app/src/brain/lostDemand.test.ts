import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandLine, LOST_DEMAND_KINDS, LOST_DEMAND_STAGES } from "./lostDemand";

const full = { id: "x1", kind: "sold_out", stage: "place", kitchenId: "k1", dishes: [{ id: "veg-thali", qty: 2 }], pin: "560102", at: "2026-12-14T13:10:00+05:30" };
const make = (o: Record<string, unknown> = {}) => lostDemandLine({ ...full, ...o });

test("a full line keeps its seven values", () => {
  assert.deepEqual(make(), full);
});

test("sold out needs a dish", () => {
  assert.deepEqual(make({ dishes: [] }), { refused: "sold_out needs a dish" });
});

test("an unknown kind is refused", () => {
  assert.deepEqual(make({ kind: "lunch" }), { refused: "bad kind" });
});

test("an unknown stage, a bad time, an empty id or a dish with no count is refused", () => {
  assert.deepEqual(make({ stage: "maybe" }), { refused: "bad stage" });
  assert.deepEqual(make({ at: "yesterday" }), { refused: "bad time" });
  assert.deepEqual(make({ id: "" }), { refused: "bad id" });
  assert.deepEqual(make({ dishes: [{ id: "veg-thali", qty: 0 }] }), { refused: "bad dish" });
  assert.deepEqual(make({ pin: "56010" }), { refused: "bad pin" });
  assert.deepEqual(make({ kitchenId: "" }), { refused: "bad kitchen" });
});

test("no person data rides along", () => {
  assert.deepEqual(make({ name: "Asha", phone: "9800000000", lat: 12.9, lng: 77.6 }), full);
});

test("who is kept when the server gives it", () => {
  assert.deepEqual(make({ who: "a1b2c3d4e5f6" }), { ...full, who: "a1b2c3d4e5f6" });
});

test("a closed kitchen with no kitchen and no pin is a fine line, and odd input never throws", () => {
  assert.deepEqual(make({ kind: "not_served", kitchenId: null, pin: null, dishes: [] }), { ...full, kind: "not_served", kitchenId: null, pin: null, dishes: [] });
  assert.deepEqual(lostDemandLine({}), { refused: "bad id" });
  assert.deepEqual(make({ dishes: "veg" }), { refused: "bad dish" });
});

test("the kinds and the stages are listed in their fixed order", () => {
  assert.deepEqual(LOST_DEMAND_KINDS, ["sold_out", "kitchen_closed", "not_served", "too_busy", "paused", "day_cap"]);
  assert.deepEqual(LOST_DEMAND_STAGES, ["look", "ask", "bill", "place"]);
});
