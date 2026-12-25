import { test } from "node:test";
import assert from "node:assert/strict";
import { wrongPins } from "./wrongPins";
import type { DoorPoint, DoorRow } from "./doorFix";
import type { DoorPlace } from "./doorPlaces";
import { DOOR_PARAMS } from "./door.params";

const P = { ...DOOR_PARAMS, version: "true_door@0" };
const PIN = { lat: 25.617, lng: 85.117 };
const dd = (day: number) => String(day).padStart(2, "0");
const row = (orderId: string, day: number, stopLat: number, customerKey = "c1", pin: DoorPoint = PIN): DoorRow => ({
  orderId, customerKey, pin, deliveredAt: `2026-12-${dd(day)}T13:05:00+05:30`, arrivingAt: null,
  fixes: ["13:04:40", "13:04:50", "13:05:00"].map((hms) => ({ at: `2026-12-${dd(day)}T${hms}+05:30`, lat: stopLat, lng: 85.117 })),
});
const place = (rows: DoorRow[]): DoorPlace =>
  ({ key: `${rows[0].customerKey}:${rows[0].orderId}`, customerKey: rows[0].customerKey, pin: rows[0].pin as DoorPoint, lastAt: rows[0].deliveredAt, rows });
const days = (n: number, stopLat: number, customerKey = "c1", from = 1) =>
  Array.from({ length: n }, (_, i) => row(`${customerKey}o${from + n - 1 - i}`, from + n - 1 - i, stopLat, customerKey));

test("a place whose stops agree 80 m away is on the list", () => {
  const list = wrongPins([place(days(3, 25.61772))], P);
  assert.equal(list.length, 1);
  assert.equal(list[0].gapM, 80);
  assert.equal(list[0].orders, 3);
});

test("a place 20 m off is not on the list", () => {
  assert.deepEqual(wrongPins([place(days(3, 25.61718))], P), []);
});

test("2 stops are not enough", () => {
  assert.deepEqual(wrongPins([place(days(2, 25.61772))], P), []);
});

test("the most used first", () => {
  const list = wrongPins([place(days(3, 25.61772, "c1")), place(days(6, 25.61772, "c2"))], P);
  assert.deepEqual(list.map((f) => f.orders), [6, 3]);
});

test("a fixed pin takes the place off", () => {
  const old = place(days(3, 25.61772, "c1", 9));
  const fixed = place([row("c1o12", 12, 25.61772, "c1", { lat: 25.61765, lng: 85.117 })]);
  assert.equal(wrongPins([old, fixed], P).some((f) => f.placeKey === old.key), false);
  assert.equal(wrongPins([old], P).some((f) => f.placeKey === old.key), true);
});
