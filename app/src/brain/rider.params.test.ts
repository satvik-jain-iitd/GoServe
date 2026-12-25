import { test } from "node:test";
import assert from "node:assert/strict";
import { NEAREST_FRESH_PARAMS, RIDER_RULE_PARAMS } from "./rider.params";

test("rule numbers", () => {
  const { version, mode, bandM, freshPingS, maxRiders } = RIDER_RULE_PARAMS;
  assert.deepEqual({ version, mode, bandM, freshPingS, maxRiders }, { version: "rider_fewest_trips@1", mode: "fewest_trips", bandM: 500, freshPingS: 90, maxRiders: 10 });
});

test("guess numbers", () => {
  assert.equal(RIDER_RULE_PARAMS.speedMPerMin, 333.33);
  assert.equal(RIDER_RULE_PARAMS.detour, 1.3);
});

test("floor 200", () => {
  assert.equal(RIDER_RULE_PARAMS.realChoiceFloor, 200);
});

test("nearest_fresh@1, 90 s, both frozen, both versions in the agreed form", () => {
  assert.deepEqual({ ...NEAREST_FRESH_PARAMS }, { version: "nearest_fresh@1", freshPingS: 90 });
  for (const p of [RIDER_RULE_PARAMS, NEAREST_FRESH_PARAMS]) {
    assert.match(p.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
    assert.equal(Object.isFrozen(p), true);
  }
});
