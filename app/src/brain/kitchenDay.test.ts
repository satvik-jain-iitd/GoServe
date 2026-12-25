import { test } from "node:test";
import assert from "node:assert/strict";
import { kitchenDayOf } from "./kitchenDay";

const day = { opensAt: "11:00", closesAt: "23:00" };
const night = { opensAt: "18:00", closesAt: "02:00" };

test("a kitchen that closes before midnight keeps the India day", () => {
  assert.equal(kitchenDayOf("2026-12-03T22:50:00+05:30", day), "2026-12-03");
});

test("a kitchen open past midnight keeps the night in the day it opened", () => {
  assert.equal(kitchenDayOf("2026-12-04T00:40:00+05:30", night), "2026-12-03");
  assert.equal(kitchenDayOf("2026-12-04T02:00:00+05:30", night), "2026-12-04");
});

test("a UTC time is read in India time", () => {
  assert.equal(kitchenDayOf("2026-12-03T20:15:00Z", day), "2026-12-04");
});

test("no hours, or odd hours, give the India day", () => {
  const at = "2026-12-03T13:05:00+05:30";
  assert.equal(kitchenDayOf(at, null), "2026-12-03");
  assert.equal(kitchenDayOf(at, { opensAt: null, closesAt: "02:00" }), "2026-12-03");
  assert.equal(kitchenDayOf(at, { opensAt: "abc", closesAt: "02:00" }), "2026-12-03");
  assert.equal(kitchenDayOf("2026-12-04T00:40:00+05:30", { opensAt: "abc", closesAt: "02:00" }), "2026-12-04");
});

test("the server's seconds are fine", () => {
  assert.equal(kitchenDayOf("2026-12-04T00:40:00+05:30", { opensAt: "18:00:00", closesAt: "02:00:00" }), "2026-12-03");
});
