import { test } from "node:test";
import assert from "node:assert/strict";
import { riderNoneReason } from "./riderNoneReason";
import type { RiderEntry, RiderPicture } from "./riderPicture";

const r = (id: string, free: boolean): RiderEntry => ({ id, free, metres: 100, tripsToday: 0, pingAgeS: 10, rank: null });
const pic = (ridersOnline: number | null, riders: RiderEntry[]): RiderPicture => ({
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: null, waitedS: null, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline, riders,
});
const busy = (n: number) => Array.from({ length: n }, (_, i) => r(`r${i + 1}`, false));

test("nobody online", () => {
  assert.deepEqual(riderNoneReason(pic(0, [])), { reason: "nobody_online", notLookedAt: 0 });
});

test("all three busy", () => {
  assert.deepEqual(riderNoneReason(pic(3, busy(3))), { reason: "all_busy", notLookedAt: 0 });
});

test("14 online, 10 listed, all busy", () => {
  assert.deepEqual(riderNoneReason(pic(14, busy(10))), { reason: "all_busy", notLookedAt: 4 });
});

test("one free rider gives null", () => {
  assert.equal(riderNoneReason(pic(3, [...busy(2), r("r3", true)])), null);
});

test("ridersOnline null counts the listed riders", () => {
  assert.deepEqual(riderNoneReason(pic(null, busy(2))), { reason: "all_busy", notLookedAt: 0 });
  assert.deepEqual(riderNoneReason(pic(null, [])), { reason: "nobody_online", notLookedAt: 0 });
});
