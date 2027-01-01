import { test } from "node:test";
import assert from "node:assert/strict";
import { nearestFreshAdviser } from "./riderNearestFresh";
import { riderRule } from "./riderRule";
import { RIDER_RULE_PARAMS } from "./rider.params";
import type { RiderEntry, RiderPicture } from "./riderPicture";

const r = (id: string, free: boolean, metres: number | null, tripsToday: number, pingAgeS: number | null): RiderEntry => ({ id, free, metres, tripsToday, pingAgeS, rank: null });
const pic = (riders: RiderEntry[]): RiderPicture => ({
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: null, waitedS: null, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: riders.length, riders,
});
const ask = (riders: RiderEntry[]) => nearestFreshAdviser().advise(pic(riders));

test("nearer fresh rider beats fewer trips", async () => {
  const riders = [r("r1", true, 400, 3, 12), r("r2", true, 1200, 1, 15)];
  assert.deepEqual(await ask(riders), { riderId: "r1" });
  assert.equal(riderRule(pic(riders), RIDER_RULE_PARAMS).chose.riderId, "r2");
});

test("a stale near rider loses", async () => {
  assert.deepEqual(await ask([r("r1", true, 100, 0, 300), r("r2", true, 600, 0, 10)]), { riderId: "r2" });
  assert.deepEqual(await ask([r("r1", true, 100, 0, null), r("r2", true, 600, 0, 90)]), { riderId: "r2" });
});

test("all busy gives none", async () => {
  assert.deepEqual(await ask([r("r1", false, 100, 0, 5)]), { riderId: "none" });
});

test("every free ping is stale: the nearest free rider", async () => {
  assert.deepEqual(await ask([r("r1", true, 900, 0, 300), r("r2", true, null, 0, 400), r("r3", true, 500, 0, 200)]), { riderId: "r3" });
});

test("name nearest_fresh, version 1", () => {
  const a = nearestFreshAdviser();
  assert.equal(a.name, "nearest_fresh");
  assert.equal(a.version, "1");
});
