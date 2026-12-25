import { test } from "node:test";
import assert from "node:assert/strict";
import { PARAMS_VERSION } from "./params";
import { NUDGE_PARAMS, nudgeParamsProblems } from "./nudge.params";

test("the first nudge numbers and their version", () => {
  assert.deepEqual({ ...NUDGE_PARAMS }, {
    version: "nudge@1", slotMinutes: 30, reachMinutes: 90, minLeadMinutes: 45, placeGraceMinutes: 15, slotCap: 8,
    maxPerDay: 1, rewardPaise: 0, freshMinutes: 5, defaultPrepMinutes: 15, leftAfterMinutes: 30,
  });
  assert.match(NUDGE_PARAMS.version, PARAMS_VERSION);
  assert.ok(Object.isFrozen(NUDGE_PARAMS));
  assert.deepEqual(nudgeParamsProblems(NUDGE_PARAMS), []);
});

test("a slot must be 15, 30 or 60 minutes", () => {
  assert.deepEqual(nudgeParamsProblems({ ...NUDGE_PARAMS, slotMinutes: 25 }), ["slotMinutes must be 15, 30 or 60"]);
  assert.deepEqual(nudgeParamsProblems({ ...NUDGE_PARAMS, slotMinutes: 60 }), []);
});

test("the lead cannot pass the reach", () => {
  assert.deepEqual(nudgeParamsProblems({ ...NUDGE_PARAMS, minLeadMinutes: 100 }), ["minLeadMinutes cannot be above reachMinutes"]);
});

test("version 1 gives no money", () => {
  assert.deepEqual(nudgeParamsProblems({ ...NUDGE_PARAMS, rewardPaise: 2000 }), ["a reward needs the owner's yes"]);
});

test("other bad numbers are named", () => {
  assert.deepEqual(nudgeParamsProblems({ ...NUDGE_PARAMS, slotCap: 0 }), ["slotCap must be a whole number above 0"]);
  assert.deepEqual(nudgeParamsProblems({ ...NUDGE_PARAMS, placeGraceMinutes: 45 }), ["placeGraceMinutes must be below minLeadMinutes"]);
  assert.deepEqual(nudgeParamsProblems({ ...NUDGE_PARAMS, version: "nudge-v1" }), ["version must look like nudge@1"]);
  assert.deepEqual(nudgeParamsProblems({ ...NUDGE_PARAMS, maxPerDay: -1 }), ["maxPerDay must be a whole number, 0 or more"]);
});
