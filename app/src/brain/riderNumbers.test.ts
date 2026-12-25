import { test } from "node:test";
import assert from "node:assert/strict";
import { riderNumbers } from "./riderNumbers";
import { RIDER_RULE_PARAMS } from "./rider.params";
import type { RiderChoice } from "./riderChoice";
import type { RiderEntry, RiderPicture } from "./riderPicture";

const r = (id: string, free: boolean, metres: number | null = 100): RiderEntry => ({ id, free, metres, tripsToday: 0, pingAgeS: 10, rank: null });
const pic = (riders: RiderEntry[], old?: true): RiderPicture => ({
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: null, waitedS: null, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: riders.length, riders, ...(old ? { old } : {}),
});
const choice = (o: { riders: RiderEntry[]; pick: string; second?: string; shelfWaitS?: number; old?: true }): RiderChoice => ({
  picture: pic(o.riders, o.old), pick: o.pick, second: o.second ? { riderId: o.second, adviser: "nearest_fresh", version: "1", ms: 0 } : null, shelfWaitS: o.shelfWaitS ?? null,
});
const two = [r("r1", true), r("r2", true)];
const forty = () => [
  ...Array.from({ length: 6 }, () => choice({ riders: [r("r1", false)], pick: "none" })),
  ...Array.from({ length: 22 }, () => choice({ riders: [r("r1", true), r("r2", false)], pick: "r1", second: "r1" })),
  ...Array.from({ length: 9 }, () => choice({ riders: two, pick: "r1", second: "r1" })),
  ...Array.from({ length: 3 }, () => choice({ riders: two, pick: "r2", second: "r1" })),
];
// speed 333.33 and detour 1.3 from RIDER_RULE_PARAMS: metres for 4.5, 2.0 and 1.5 guessed minutes
const metresFor = (min: number) => (min * RIDER_RULE_PARAMS.speedMPerMin) / RIDER_RULE_PARAMS.detour;

test("40 lines: 6 none, 22 one free, 12 real choices", () => {
  const n = riderNumbers(forty(), RIDER_RULE_PARAMS);
  assert.deepEqual([n.choices, n.noRider, n.oneFree, n.realChoice], [40, 6, 22, 12]);
});

test("12 real choices, 9 agreed, 3 differed", () => {
  const n = riderNumbers(forty(), RIDER_RULE_PARAMS);
  assert.deepEqual([n.agreed, n.differed], [9, 3]);
  assert.equal(riderNumbers([choice({ riders: two, pick: "r1" })], RIDER_RULE_PARAMS).agreed, 0); // no second answer
});

test("guessed minutes on the 3 differing lines", () => {
  const lines = [
    choice({ riders: [r("a", true, 0), r("b", true, metresFor(4.5))], pick: "b", second: "a" }),
    choice({ riders: [r("a", true, 0), r("b", true, metresFor(2))], pick: "b", second: "a" }),
    choice({ riders: [r("a", true, 0), r("b", true, metresFor(1.5))], pick: "a", second: "b" }),
  ];
  const n = riderNumbers(lines, RIDER_RULE_PARAMS);
  assert.equal(n.pickLostMin, 6.5);
  assert.equal(n.secondLostMin, 1.5);
});

test("verdict under the floor", () => {
  assert.equal(riderNumbers(forty(), RIDER_RULE_PARAMS).verdict, "Too few real choices to judge: 12 of 200.");
  assert.equal(riderNumbers(forty(), { ...RIDER_RULE_PARAMS, realChoiceFloor: 12 }).verdict, "Enough real choices to judge: 12.");
});

test("median shelf wait of 120, 300, 390 is 300", () => {
  const n = riderNumbers([120, 390, 300].map((s) => choice({ riders: two, pick: "r1", shelfWaitS: s })), RIDER_RULE_PARAMS);
  assert.equal(n.medianShelfWaitS, 300);
  assert.equal(riderNumbers([], RIDER_RULE_PARAMS).medianShelfWaitS, null);
});

test("old pictures count but add no guessed minutes", () => {
  const n = riderNumbers([choice({ riders: [r("a", true, 10), r("b", true, 5000)], pick: "b", second: "a", old: true })], RIDER_RULE_PARAMS);
  assert.deepEqual([n.realChoice, n.differed, n.pickLostMin, n.secondLostMin], [1, 1, 0, 0]);
});
