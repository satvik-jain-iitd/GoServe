import { test } from "node:test";
import assert from "node:assert/strict";
import { riderChoiceLine } from "./riderLine";
import { riderRule } from "./riderRule";
import { RIDER_RULE_PARAMS } from "./rider.params";
import type { RiderEntry, RiderPicture } from "./riderPicture";

const r = (id: string, free: boolean, metres: number, tripsToday: number): RiderEntry => ({ id, free, metres, tripsToday, pingAgeS: 10, rank: null });
const pic = (riders: RiderEntry[]): RiderPicture => ({
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: "2026-12-11T13:05:00+05:30", waitedS: 2, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: riders.length, riders,
});
const three = () => pic([r("r1", true, 1200, 2), r("r2", true, 2100, 0), r("r3", false, 300, 0)]);
const lineOf = (picture: RiderPicture, shadow?: Parameters<typeof riderChoiceLine>[0]["shadow"]) =>
  riderChoiceLine({ id: "rider_choice:o1:1", picture, decision: riderRule(picture, RIDER_RULE_PARAMS), ...(shadow ? { shadow } : {}) });

test("the line holds the picture word for word", () => {
  const p = three();
  const l = lineOf(p);
  assert.equal(l.kind, "rider_choice");
  assert.equal(l.orderId, "o1");
  assert.equal(l.kitchenId, "k1");
  assert.equal(l.at, "2026-12-11T13:05:02+05:30");
  assert.equal(l.ruleVersion, "rider_fewest_trips@1");
  assert.deepEqual(l.chose, { riderId: "r2" });
  assert.deepEqual(l.seen, p);
  assert.equal("shadow" in l, false);
});

test("all busy: chose none with all_busy", () => {
  assert.deepEqual(lineOf(pic([r("r1", false, 1, 0), r("r2", false, 2, 0), r("r3", false, 3, 0)])).chose, { riderId: "none", reason: "all_busy" });
});

test("the shadow slot keeps the second answer", () => {
  const l = lineOf(three(), { adviser: "nearest_fresh", version: "1", chose: { riderId: "r1" }, ms: 0 });
  assert.deepEqual(l.shadow, { adviser: "nearest_fresh", version: "1", chose: { riderId: "r1" }, ms: 0 });
  assert.equal(l.chose.riderId, "r2");
});

test("same inputs twice give equal lines", () => {
  assert.deepEqual(lineOf(three()), lineOf(three()));
});

test("the line keeps its own copy", () => {
  const p = three();
  const l = lineOf(p);
  p.riders[0].tripsToday = 99;
  assert.equal((l.seen.riders as RiderEntry[])[0].tripsToday, 2);
});
