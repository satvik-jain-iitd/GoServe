import { test } from "node:test";
import assert from "node:assert/strict";
import { riderRule, riderRuleOrder } from "./riderRule";
import { RIDER_RULE_PARAMS } from "./rider.params";
import type { RiderEntry, RiderPicture } from "./riderPicture";

const r = (id: string, free: boolean, metres: number | null, tripsToday: number, rank: number | null = null): RiderEntry => ({ id, free, metres, tripsToday, pingAgeS: 10, rank });
const pic = (riders: RiderEntry[]): RiderPicture => ({
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: "2026-12-11T13:05:00+05:30", waitedS: 2, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: riders.length, riders,
});
const pick = (riders: RiderEntry[]) => riderRule(pic(riders), RIDER_RULE_PARAMS).chose.riderId;

test("free rider with the fewest trips wins (web decide.test.js)", () => {
  assert.equal(pick([r("r1", true, 1200, 2), r("r2", true, 2100, 0), r("r3", false, 300, 0)]), "r2");
});

test("same trips: the nearer rider wins", () => {
  assert.equal(pick([r("a", true, 900, 1), r("b", true, 400, 1)]), "b");
  assert.deepEqual(riderRuleOrder(pic([r("a", true, 900, 1), r("b", true, 400, 1), r("c", false, 1, 0)])).map((x) => x.id), ["b", "a"]);
});

test("all busy gives none", () => {
  assert.equal(pick([r("a", false, 900, 1), r("b", false, 400, 1)]), "none");
  assert.equal(pick([]), "none");
});

test("a rank on every rider is followed, trips are not looked at", () => {
  assert.equal(pick([r("r1", true, 100, 0, 2), r("r2", true, 900, 9, 1)]), "r2");
  assert.equal(pick([r("r1", true, 100, 0, 2), r("r2", true, 900, 9, null)]), "r1"); // a missing rank: trips decide
});

test("same picture twice gives equal answers with the version", () => {
  const params = { ...RIDER_RULE_PARAMS, version: "rider_fewest_trips@3" };
  const p = pic([r("a", true, 900, 1), r("b", true, 400, 1)]);
  const one = riderRule(p, params), two = riderRule(p, params);
  assert.deepEqual(one, two);
  assert.equal(one.ruleVersion, "rider_fewest_trips@3");
});

test("metres null sorts as 0, as the database does", () => {
  assert.equal(pick([r("b", true, 50, 1), r("a", true, null, 1)]), "a");
});
