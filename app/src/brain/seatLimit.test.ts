import { test } from "node:test";
import assert from "node:assert/strict";
import { seatMayAsk } from "./seatLimit";
import { SEAT_GUARD_PARAMS } from "./seat.params";

const at = "2026-12-11T12:00:00+05:30";
const fails = { callsToday: 10, failsInARow: 3, lastFailAt: "2026-12-11T13:00:00+05:30" };

test("under the cap may ask", () => {
  assert.deepEqual(seatMayAsk({ dailyCap: 500 }, { callsToday: 499, failsInARow: 0 }, at, SEAT_GUARD_PARAMS), { ok: true });
});

test("at the cap may not", () => {
  assert.deepEqual(seatMayAsk({ dailyCap: 500 }, { callsToday: 500, failsInARow: 0 }, at, SEAT_GUARD_PARAMS), { ok: false, why: "daily_cap" });
});

test("a cap of 0, the default, never asks", () => {
  assert.deepEqual(seatMayAsk({ dailyCap: 0 }, { callsToday: 0, failsInARow: 0 }, at, SEAT_GUARD_PARAMS), { ok: false, why: "daily_cap" });
});

test("3 failures pause the seat", () => {
  assert.deepEqual(seatMayAsk({ dailyCap: 500 }, fails, "2026-12-11T13:05:00+05:30", SEAT_GUARD_PARAMS), { ok: false, why: "paused" });
  assert.deepEqual(seatMayAsk({ dailyCap: 500 }, fails, "2026-12-11T13:09:59+05:30", SEAT_GUARD_PARAMS), { ok: false, why: "paused" });
});

test("the pause ends", () => {
  assert.deepEqual(seatMayAsk({ dailyCap: 500 }, fails, "2026-12-11T13:11:00+05:30", SEAT_GUARD_PARAMS), { ok: true });
  assert.deepEqual(seatMayAsk({ dailyCap: 500 }, { ...fails, failsInARow: 2 }, "2026-12-11T13:05:00+05:30", SEAT_GUARD_PARAMS), { ok: true });
});
