// 5-S02: start-by and ready-by for a batch.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cookTimesOf } from "./cookTimes";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();

test("ready-by is the slot start less the lead; start-by is ready-by less the cook time", () => {
  assert.deepEqual(cookTimesOf(at("12:30"), 40, 10), { readyBy: at("12:20"), startBy: at("11:40") });
});

test("a slot just after midnight starts the day before", () => {
  assert.equal(cookTimesOf(at("00:10", "13"), 40, 10).startBy, at("23:20", "12"));
});

test("a 0 minute cook: ready-by and start-by are the same", () => {
  assert.deepEqual(cookTimesOf(at("12:30"), 0, 10), { readyBy: at("12:20"), startBy: at("12:20") });
});

test("a minus cook time is refused", () => {
  assert.throws(() => cookTimesOf(at("12:30"), -5, 10), /cookMinutes must be 0 or more/);
});

test("a cook time that is not a number is refused", () => {
  assert.throws(() => cookTimesOf(at("12:30"), Number.NaN, 10), /cookMinutes must be 0 or more/);
});
