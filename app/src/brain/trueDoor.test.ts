import { test } from "node:test";
import assert from "node:assert/strict";
import { trueDoor, type DoorStopAt } from "./trueDoor";
import { DOOR_PARAMS } from "./door.params";

const P = { ...DOOR_PARAMS, version: "true_door@0" };
const st = (lat: number, day: number, lng = 85.117): DoorStopAt => ({ lat, lng, at: `2026-12-${String(day).padStart(2, "0")}T13:05:00+05:30` });
const three = [st(25.61772, 9), st(25.61774, 10, 85.11702), st(25.6177, 11, 85.11698)];

test("3 stops that agree give the door", () => {
  assert.deepEqual(trueDoor(three, P), { lat: 25.61772, lng: 85.117, stops: 3 });
});

test("2 stops are not enough", () => {
  assert.equal(trueDoor(three.slice(0, 2), P), null);
});

test("stops that do not agree give no door", () => {
  assert.equal(trueDoor([st(25.617, 9), st(25.618, 10), st(25.619, 11)], P), null);
});

test("a stop 60 m away at the bike is left out", () => {
  assert.deepEqual(trueDoor([...three, st(25.61826, 12)], P), { lat: 25.61772, lng: 85.117, stops: 3 });
});

test("only the newest 5 count", () => {
  const old = [1, 2, 3].map((d) => st(25.62024, d));
  const recent = [25.6177, 25.61771, 25.61772, 25.61773, 25.61774].map((lat, i) => st(lat, 4 + i));
  assert.deepEqual(trueDoor([...old, ...recent], P), { lat: 25.61772, lng: 85.117, stops: 5 });
  // more old stops than new ones still lose: only the newest 5 are looked at
  const manyOld = [1, 2, 3, 4, 5, 6].map((d) => st(25.62024, d));
  const late = [25.6177, 25.61771, 25.61772, 25.61773, 25.61774].map((lat, i) => st(lat, 7 + i));
  assert.deepEqual(trueDoor([...manyOld, ...late], P), { lat: 25.61772, lng: 85.117, stops: 5 });
});
