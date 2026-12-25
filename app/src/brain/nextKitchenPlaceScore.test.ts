// 9-S06: the score of one candidate place: the unserved pins in reach.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEXT_KITCHEN_PARAMS } from "./nextKitchen.params";
import { nextKitchenPlaceScore, type NextKitchenPinIn, type NextKitchenPlace } from "./nextKitchenPlaceScore";
import type { NextKitchenServed } from "./nextKitchenServed";

const P = { ...NEXT_KITCHEN_PARAMS, version: "next_kitchen@0" };
const KB: NextKitchenPlace = { id: "p1", name: "Kankarbagh", lat: 25.6, lng: 85.2, rentPaise: 3000000 };
const pin = (code: string, score: number, km: number, o: { served?: NextKitchenServed; askers?: number; lna?: number; hidden?: boolean } = {}): NextKitchenPinIn => {
  const askers = o.askers ?? 2, lookedNotAsked = o.lna ?? 3;
  return { pin: { pin: code, lookers: askers + lookedNotAsked, askers, lookedNotAsked, hidden: o.hidden ?? false }, centre: { lat: 25.6 + km / 111.195, lng: 85.2 }, served: o.served ?? "unserved", score };
};
const TWO = [pin("800026", 4, 2.0), pin("800020", 6, 1.1)];

test("it adds the unserved pins in reach", () => {
  const s = nextKitchenPlaceScore(KB, TWO, P);
  assert.equal(s.score, 10);
  assert.deepEqual(s.pins.map((x) => x.pin), ["800020", "800026"]);
  assert.ok(Math.abs(s.pins[0].metres - 1100) <= 1 && Math.abs(s.pins[1].metres - 2000) <= 1, JSON.stringify(s.pins));
  assert.equal(Number.isInteger(s.pins[0].metres), true);
  assert.deepEqual([s.placeId, s.name, s.rentPaise], ["p1", "Kankarbagh", 3000000]);
});

test("a pin out of reach is left out", () => {
  const s = nextKitchenPlaceScore(KB, [...TWO, pin("800030", 9, 3.1)], P);
  assert.deepEqual([s.score, s.pins.length], [10, 2]);
});

test("a served or unknown pin adds nothing", () => {
  const s = nextKitchenPlaceScore(KB, [...TWO, pin("800031", 8, 0.5, { served: "served" }), pin("800033", 8, 0.5, { served: "unknown" })], P);
  assert.deepEqual([s.score, s.pins.length], [10, 2]);
});

test("a small pin counts but shows no counts", () => {
  const s = nextKitchenPlaceScore(KB, [...TWO, pin("800032", 2, 1.0, { hidden: true, askers: 1, lna: 1 })], P);
  assert.equal(s.score, 12);
  assert.deepEqual(s.pins.find((x) => x.pin === "800032")?.show, { pin: "800032", hidden: "fewer than 3" });
});

test("the people in reach are summed", () => {
  const s = nextKitchenPlaceScore(KB, [...TWO, pin("800032", 2, 1.0, { hidden: true, askers: 1, lna: 1 }), pin("800030", 9, 3.1)], P);
  assert.deepEqual([s.askers, s.lookedNotAsked], [5, 7]);
});
