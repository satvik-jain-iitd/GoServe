import { test } from "node:test";
import assert from "node:assert/strict";
import { placeDoorFacts } from "./placeDoorFacts";
import type { DoorRow } from "./doorFix";
import type { DoorPlace } from "./doorPlaces";
import { DOOR_PARAMS } from "./door.params";

const P = { ...DOOR_PARAMS, version: "true_door@0" };
const PIN = { lat: 25.617, lng: 85.117 };
const row = (orderId: string, day: number, stopLat: number, doorMin?: number): DoorRow => {
  const d = `2026-12-${String(day).padStart(2, "0")}T13:05:00+05:30`;
  const ms = new Date(d).getTime();
  return {
    orderId, customerKey: "c1", pin: PIN, deliveredAt: d,
    fixes: ["13:04:40", "13:04:50", "13:05:00"].map((hms) => ({ at: `2026-12-${String(day).padStart(2, "0")}T${hms}+05:30`, lat: stopLat, lng: 85.117 })),
    arrivingAt: doorMin === undefined ? null : new Date(ms - doorMin * 60000).toISOString(),
  };
};
const place = (rows: DoorRow[]): DoorPlace => ({ key: `c1:${rows[0].orderId}`, customerKey: "c1", pin: PIN, lastAt: rows[0].deliveredAt, rows });

test("3 stops that agree give a learned door and its gap", () => {
  const f = placeDoorFacts(place([row("o3", 11, 25.61772), row("o2", 10, 25.61772), row("o1", 9, 25.61772)]), P);
  assert.deepEqual(f.door, { lat: 25.61772, lng: 85.117 });
  assert.equal(f.source, "learned");
  assert.equal(f.gapM, 80);
  assert.equal(f.stops, 3);
});

test("2 stops keep the pin", () => {
  const f = placeDoorFacts(place([row("o2", 10, 25.61772), row("o1", 9, 25.61772)]), P);
  assert.deepEqual(f.door, PIN);
  assert.equal(f.source, "pin");
  assert.equal(f.gapM, null);
});

test("the usual door minutes are the middle value", () => {
  assert.equal(placeDoorFacts(place([row("o3", 11, 25.61772, 9), row("o2", 10, 25.61772, 3), row("o1", 9, 25.61772, 2)]), P).doorMin, 3);
});

test("fewer than 3 orders with both times give no door minutes", () => {
  assert.equal(placeDoorFacts(place([row("o3", 11, 25.61772), row("o2", 10, 25.61772, 3), row("o1", 9, 25.61772, 2)]), P).doorMin, null);
});

test("counts and version", () => {
  const f = placeDoorFacts(place([row("o4", 12, 25.61772), row("o3", 11, 25.61772), row("o2", 10, 25.61772), row("o1", 9, 25.61772)]), P);
  assert.equal(f.orders, 4);
  assert.equal(f.newestOrderId, "o4");
  assert.equal(f.ruleVersion, P.version);
});
