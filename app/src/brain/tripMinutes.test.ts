import { test } from "node:test";
import assert from "node:assert/strict";
import { ROSTER_PARAMS } from "./roster.params";
import { tripMinutesOf } from "./tripMinutes";

const GIVEN = "2026-12-11T07:30:00.000Z";
const trip = (min: number) => ({ givenAt: GIVEN, deliveredAt: new Date(Date.parse(GIVEN) + min * 60_000).toISOString() });
const many = (n: number, min: number) => Array.from({ length: n }, () => trip(min));

test("21 real trips give their middle value", () => {
  assert.deepEqual(tripMinutesOf([...many(10, 20), trip(23), ...many(10, 26)], ROSTER_PARAMS), { tripMin: 23, basis: "measured", used: 21 });
});

test("too few trips keep the default", () => {
  assert.deepEqual(tripMinutesOf(many(5, 30), ROSTER_PARAMS), { tripMin: 20, basis: "too few trips", used: 5 });
});

test("very long and very short trips are left out", () => {
  assert.deepEqual(tripMinutesOf([...many(23, 23), trip(400), trip(1)], ROSTER_PARAMS), { tripMin: 23, basis: "measured", used: 23 });
});

test("a trip with no delivered time is not a trip", () => {
  assert.equal(tripMinutesOf([...many(3, 23), { givenAt: GIVEN, deliveredAt: null }, { givenAt: null, deliveredAt: GIVEN }], ROSTER_PARAMS).used, 3);
});
