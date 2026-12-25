import { test } from "node:test";
import assert from "node:assert/strict";
import { doorPlaces } from "./doorPlaces";
import type { DoorPoint, DoorRow } from "./doorFix";
import { DOOR_PARAMS } from "./door.params";

const P = { ...DOOR_PARAMS, version: "true_door@0" };
const r = (orderId: string, customerKey: string, pin: DoorPoint | null, day: number): DoorRow =>
  ({ orderId, customerKey, pin, fixes: [], arrivingAt: null, deliveredAt: `2026-12-${String(day).padStart(2, "0")}T13:05:00+05:30` });
const three = [r("o1", "c1", { lat: 25.617, lng: 85.117 }, 9), r("o2", "c1", { lat: 25.61705, lng: 85.117 }, 10), r("o3", "c1", { lat: 25.6171, lng: 85.11702 }, 11)];

test("pins within 20 m of one customer are one place", () => {
  const p = doorPlaces(three, P);
  assert.equal(p.length, 1);
  assert.equal(p[0].rows.length, 3);
  assert.equal(p[0].key, "c1:o3");
});

test("pins 111 m apart are two places", () => {
  assert.equal(doorPlaces([r("o1", "c1", { lat: 25.617, lng: 85.117 }, 9), r("o2", "c1", { lat: 25.618, lng: 85.117 }, 10)], P).length, 2);
});

test("two customers never share a place", () => {
  assert.equal(doorPlaces([r("o1", "c1", { lat: 25.617, lng: 85.117 }, 9), r("o2", "c2", { lat: 25.617, lng: 85.117 }, 10)], P).length, 2);
});

test("a row with no pin is in no place", () => {
  const p = doorPlaces([...three, r("o4", "c1", null, 12)], P);
  assert.equal(p.length, 1);
  assert.equal(p[0].rows.some((x) => x.orderId === "o4"), false);
});

test("the place's pin is its newest row's pin", () => {
  const p = doorPlaces(three, P);
  assert.deepEqual(p[0].pin, { lat: 25.6171, lng: 85.11702 });
  assert.equal(p[0].lastAt, "2026-12-11T13:05:00+05:30");
  assert.equal(three[0].orderId, "o1"); // the caller's list keeps its order
});
