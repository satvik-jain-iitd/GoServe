import { test } from "node:test";
import assert from "node:assert/strict";
import { riderChoiceOfLine } from "./riderChoice";
import { RIDER_RULE_PARAMS } from "./rider.params";
import type { DecisionLine } from "./diary";
import type { RiderPicture } from "./riderPicture";

/** In F2-S11's shape: fromDecisionLog keeps state and options in seen. */
const old = (o: Partial<DecisionLine> = {}): DecisionLine => ({
  id: "decision_log:7", kind: "rider_choice", at: "2026-12-01T13:05:00+05:30", kitchenId: "k1", orderId: "o1",
  seen: {
    order_id: "o1",
    riders: [{ id: "r1", free: true, distance_m: 1200, trips_done: 2 }, { id: "r2", free: true, distance_m: 2100, trips_done: 0 }, { id: "r3", free: false, distance_m: 0, trips_done: 0 }],
    options: ["r1", "r2"],
  },
  ruleVersion: "rider_rules_v2@unknown", chose: { riderId: "r2", by: "rule", chance: 1 }, ...o,
});

test("old line, no model", () => {
  const c = riderChoiceOfLine(old(), RIDER_RULE_PARAMS);
  assert.equal(c?.pick, "r2");
  assert.equal(c?.picture.riders.length, 3);
  assert.equal(c?.second, null);
  assert.deepEqual(c?.picture.riders[0], { id: "r1", free: true, metres: 1200, tripsToday: 2, pingAgeS: null, rank: null });
});

test("old line with jev shadow", () => {
  const c = riderChoiceOfLine(old({ shadow: { adviser: "jev", version: "typesafe/jev-1.13", chose: { riderId: "r1", confidence: 0.81 }, ms: 640 } }), RIDER_RULE_PARAMS);
  assert.deepEqual(c?.second, { riderId: "r1", adviser: "jev", version: "typesafe/jev-1.13", ms: 640 });
});

test("distance_m 0 becomes null and the picture is old", () => {
  const p = riderChoiceOfLine(old(), RIDER_RULE_PARAMS)?.picture;
  assert.equal(p?.riders[2].metres, null);
  assert.equal(p?.riders[2].pingAgeS, null);
  assert.equal(p?.old, true);
  assert.equal(p?.ridersOnline, null);
  assert.equal(p?.kitchenId, "k1");
  assert.equal(p?.now, "2026-12-01T13:05:00+05:30");
  assert.equal(p?.mode, "fewest_trips");
});

test("no riders gives null", () => {
  assert.equal(riderChoiceOfLine(old({ seen: { order_id: "o1" } }), RIDER_RULE_PARAMS), null);
  assert.equal(riderChoiceOfLine(old({ seen: { riders: [] } }), RIDER_RULE_PARAMS), null);
  assert.equal(riderChoiceOfLine(old({ seen: { riders: [null, 3] } }), RIDER_RULE_PARAMS), null);
  assert.equal(riderChoiceOfLine(old({ chose: {} }), RIDER_RULE_PARAMS), null);
});

test("no outcome gives shelf wait null; outcome readyToPickupMin 9 gives 540", () => {
  assert.equal(riderChoiceOfLine(old(), RIDER_RULE_PARAMS)?.shelfWaitS, null);
  assert.equal(riderChoiceOfLine(old({ outcome: { endedAs: "delivered", readyToPickupMin: 9 } }), RIDER_RULE_PARAMS)?.shelfWaitS, 540);
});

test("a new line (seen is a RiderPicture) is read as it is", () => {
  const picture: RiderPicture = {
    now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: "2026-12-11T13:05:00+05:30", waitedS: 2, why: "ready",
    mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: 4,
    riders: [{ id: "r1", free: true, metres: 0, tripsToday: 1, pingAgeS: 12, rank: null }],
  };
  const c = riderChoiceOfLine(old({ seen: picture as unknown as Record<string, unknown>, chose: { riderId: "r1" } }), RIDER_RULE_PARAMS);
  assert.deepEqual(c, { picture, pick: "r1", second: null, shelfWaitS: null });
  assert.equal(c?.picture.riders[0].metres, 0); // a new line's 0 is a real 0
});
