import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_PARAMS } from "./nudge.params";
import { nudgeIstMinute, nudgeIstTime, nudgeSlots, type NudgeHours } from "./nudgeSlots";

const hours = (x: Partial<NudgeHours> = {}): NudgeHours => ({ open: true, active: true, opensAt: "11:00", closesAt: "22:30", ...x });

test("two later slots at 12:40", () => {
  assert.deepEqual(nudgeSlots("2026-12-11T07:10:00.000Z", hours(), NUDGE_PARAMS), [
    { from: "2026-12-11T13:30:00+05:30", to: "2026-12-11T14:00:00+05:30" },
    { from: "2026-12-11T14:00:00+05:30", to: "2026-12-11T14:30:00+05:30" },
  ]);
});

test("none just before closing", () => {
  assert.deepEqual(nudgeSlots("2026-12-11T16:30:00.000Z", hours(), NUDGE_PARAMS), []);
});

test("a slot must end by closing", () => {
  assert.deepEqual(nudgeSlots("2026-12-11T16:00:00.000Z", hours(), NUDGE_PARAMS), []);
  assert.deepEqual(nudgeSlots("2026-12-11T16:00:00.000Z", hours({ closesAt: "22:45" }), NUDGE_PARAMS), []);
  assert.deepEqual(nudgeSlots("2026-12-11T16:00:00.000Z", hours({ closesAt: "23:00:00" }), NUDGE_PARAMS), [
    { from: "2026-12-11T22:30:00+05:30", to: "2026-12-11T23:00:00+05:30" },
  ]);
});

test("a paused kitchen has no later slot", () => {
  assert.deepEqual(nudgeSlots("2026-12-11T07:10:00.000Z", hours({ open: false }), NUDGE_PARAMS), []);
  assert.deepEqual(nudgeSlots("2026-12-11T07:10:00.000Z", hours({ active: false }), NUDGE_PARAMS), []);
});

test("the same input gives the same list", () => {
  assert.deepEqual(nudgeSlots("2026-12-11T07:10:00.000Z", hours(), NUDGE_PARAMS), nudgeSlots("2026-12-11T07:10:00.000Z", hours(), NUDGE_PARAMS));
  assert.equal(nudgeIstMinute("2026-12-11T07:10:00.000Z"), 760);
  assert.equal(nudgeIstTime("2026-12-11", 810), "2026-12-11T13:30:00+05:30");
});
