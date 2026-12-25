import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_PARAMS } from "./nudge.params";
import { nudgeSlotLoad } from "./nudgeSlotLoad";

test("booked plus half the hour's forecast", () => {
  assert.deepEqual(nudgeSlotLoad(3, 6, NUDGE_PARAMS), { expected: 6, room: 2, basis: "forecast" });
});

test("no forecast counts the booked only", () => {
  assert.deepEqual(nudgeSlotLoad(3, null, NUDGE_PARAMS), { expected: 3, room: 5, basis: "no_forecast" });
});

test("room is never below 0", () => {
  assert.equal(nudgeSlotLoad(9, null, NUDGE_PARAMS).room, 0);
});

test("room rounds down, and a bad forecast is no forecast", () => {
  assert.deepEqual(nudgeSlotLoad(3, 5, NUDGE_PARAMS), { expected: 5.5, room: 2, basis: "forecast" });
  assert.deepEqual(nudgeSlotLoad(3, -2, NUDGE_PARAMS), { expected: 3, room: 5, basis: "no_forecast" });
  assert.deepEqual(nudgeSlotLoad(3, Number.NaN, NUDGE_PARAMS), { expected: 3, room: 5, basis: "no_forecast" });
});
