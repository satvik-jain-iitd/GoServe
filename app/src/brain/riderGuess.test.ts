import { test } from "node:test";
import assert from "node:assert/strict";
import { riderMinutesLost } from "./riderGuess";
import { RIDER_RULE_PARAMS } from "./rider.params";
import type { RiderEntry, RiderPicture } from "./riderPicture";

const r = (id: string, free: boolean, metres: number | null): RiderEntry => ({ id, free, metres, tripsToday: 0, pingAgeS: 10, rank: null });
const pic = (riders: RiderEntry[]): RiderPicture => ({
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: null, waitedS: null, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: riders.length, riders,
});
const params = { speedMPerMin: 250, detour: 1.4 };
const two = pic([r("r1", true, 400), r("r2", true, 1200)]);

test("r2 is 4.5 minutes behind r1", () => {
  assert.deepEqual(riderMinutesLost(two, "r2", params), { minutes: 4.5, missed: false });
  assert.deepEqual(riderMinutesLost(two, "r1", params), { minutes: 0, missed: false });
  assert.deepEqual(riderMinutesLost(two, "r2", RIDER_RULE_PARAMS), { minutes: 3.1, missed: false }); // the shipped 333.33 and 1.3
});

test("a busy pick gives null", () => {
  assert.deepEqual(riderMinutesLost(pic([r("r1", true, 400), r("r3", false, 100)]), "r3", params), { minutes: null, missed: false });
  assert.deepEqual(riderMinutesLost(two, "r9", params), { minutes: null, missed: false });
});

test("none while r1 is free", () => {
  assert.deepEqual(riderMinutesLost(two, "none", params), { minutes: null, missed: true });
});

test("none while nobody is free", () => {
  assert.deepEqual(riderMinutesLost(pic([r("r1", false, 400)]), "none", params), { minutes: 0, missed: false });
});

test("metres null gives null", () => {
  assert.deepEqual(riderMinutesLost(pic([r("r1", true, 400), r("r2", true, null)]), "r2", params), { minutes: null, missed: false });
  assert.deepEqual(riderMinutesLost(pic([r("r1", true, null), r("r2", true, 800)]), "r2", params), { minutes: 0, missed: false });
});
