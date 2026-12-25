import { test } from "node:test";
import assert from "node:assert/strict";
import { PARAMS_VERSION } from "./params";
import { ROSTER_PARAMS, rosterParamsProblems } from "./roster.params";

test("the first roster numbers and their version", () => {
  assert.deepEqual({ ...ROSTER_PARAMS }, {
    version: "roster@1", slotMinutes: 60, tripMin: 20, backMin: 5, targetBusyShare: 0.7, floorRiders: 1,
    minTrips: 20, tripMinLo: 5, tripMinHi: 120, rightGap: 0.5,
  });
  assert.match(ROSTER_PARAMS.version, PARAMS_VERSION);
  assert.ok(Object.isFrozen(ROSTER_PARAMS));
});

test("a busy share must be above 0 and at most 1", () => {
  assert.deepEqual(rosterParamsProblems({ ...ROSTER_PARAMS, targetBusyShare: 0 }), ["targetBusyShare"]);
  assert.deepEqual(rosterParamsProblems({ ...ROSTER_PARAMS, targetBusyShare: 1.2 }), ["targetBusyShare"]);
  assert.deepEqual(rosterParamsProblems({ ...ROSTER_PARAMS, targetBusyShare: 1 }), []);
});

test("a slot of 0 minutes is refused", () => {
  assert.deepEqual(rosterParamsProblems({ ...ROSTER_PARAMS, slotMinutes: 0 }), ["slotMinutes"]);
});

test("the shipped numbers pass the check", () => {
  assert.deepEqual(rosterParamsProblems(ROSTER_PARAMS), []);
  assert.deepEqual(rosterParamsProblems({ ...ROSTER_PARAMS, floorRiders: -1 }), ["floorRiders"]);
  assert.deepEqual(rosterParamsProblems({ ...ROSTER_PARAMS, floorRiders: 1.5 }), ["floorRiders"]);
  assert.deepEqual(rosterParamsProblems({ ...ROSTER_PARAMS, version: "roster-v1" }), ["version"]);
  assert.deepEqual(rosterParamsProblems({ ...ROSTER_PARAMS, tripMinLo: 130 }), ["tripMinLo"]);
});
