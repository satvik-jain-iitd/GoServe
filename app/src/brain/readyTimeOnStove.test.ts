import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimeOnStove } from "./readyTimeOnStove";
import type { ReadyTimeOrder } from "./readyTime.params";

// India clock "HH:MM" on 11 Dec 2026 as an ISO time (India is UTC + 5:30).
const at = (hhmm: string) => new Date(Date.parse(`2026-12-11T${hhmm}:00.000+05:30`)).toISOString();
let n = 0;
const o = (acc: string, ready: string | null = null, cancel: string | null = null): ReadyTimeOrder => ({
  orderId: `o${++n}`, acceptedAt: at(acc), readyAt: ready && at(ready), cancelledAt: cancel && at(cancel), itemCount: 1, lineCount: 1,
});
const NOW = "2026-12-11T07:35:00.000Z"; // 13:05 India time

test("three accepted orders with no Ready tap are on the stove", () => {
  assert.equal(at("13:05"), NOW);
  assert.equal(readyTimeOnStove([o("13:00"), o("13:02"), o("13:04")], NOW), 3);
});

test("an order that turned Ready before the moment is off the stove", () => {
  assert.equal(readyTimeOnStove([o("13:00", "13:03"), o("13:02"), o("13:04")], NOW), 2);
});

test("a cancelled order is off the stove", () => {
  assert.equal(readyTimeOnStove([o("13:00"), o("13:02", null, "13:03"), o("13:04")], NOW), 2);
});

test("an order accepted after the moment is not counted", () => {
  assert.equal(readyTimeOnStove([o("13:00"), o("13:02"), o("13:04"), o("13:06")], NOW), 3);
});

test("an order accepted at the very moment is not counted", () => {
  assert.equal(readyTimeOnStove([o("13:00"), o("13:02"), o("13:04"), o("13:05")], NOW), 3);
});
