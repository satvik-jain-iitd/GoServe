import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreDoors } from "./doorScore";
import type { DoorRow } from "./doorFix";
import type { DoorPlace } from "./doorPlaces";
import { DOOR_PARAMS } from "./door.params";

const P = { ...DOOR_PARAMS, version: "true_door@0" };
const PIN = { lat: 25.617, lng: 85.117 };
const dd = (day: number) => String(day).padStart(2, "0");
const row = (orderId: string, day: number, stopLat: number): DoorRow => ({
  orderId, customerKey: "c1", pin: PIN, deliveredAt: `2026-12-${dd(day)}T13:05:00+05:30`, arrivingAt: null,
  fixes: ["13:04:40", "13:04:50", "13:05:00"].map((hms) => ({ at: `2026-12-${dd(day)}T${hms}+05:30`, lat: stopLat, lng: 85.117 })),
});
const place = (rows: DoorRow[]): DoorPlace => ({ key: `c1:${rows[0].orderId}`, customerKey: "c1", pin: PIN, lastAt: rows[0].deliveredAt, rows });

test("the learned door is nearer to the next stop than the pin", () => {
  const p = place([row("o4", 12, 25.61774), row("o3", 11, 25.61772), row("o2", 10, 25.61772), row("o1", 9, 25.61772)]);
  assert.deepEqual(scoreDoors([p], P), { places: 1, doorBetter: 1, pinBetter: 0, medianDoorM: 2, medianPinM: 82 });
});

test("the pin wins when the next stop is on the pin", () => {
  const s = scoreDoors([place([row("o4", 12, 25.617), row("o3", 11, 25.61718), row("o2", 10, 25.61718), row("o1", 9, 25.61718)])], P);
  assert.equal(s.pinBetter, 1);
  assert.equal(s.doorBetter, 0);
});

test("a place with only 3 stops is not scored", () => {
  assert.equal(scoreDoors([place([row("o3", 11, 25.61772), row("o2", 10, 25.61772), row("o1", 9, 25.61772)])], P).places, 0);
});

test("nothing scored", () => {
  assert.deepEqual(scoreDoors([], P), { places: 0, doorBetter: 0, pinBetter: 0, medianDoorM: null, medianPinM: null });
});
