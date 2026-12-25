import { test } from "node:test";
import assert from "node:assert/strict";
import { briefDayOf, briefTitleOf, briefWeekBefore } from "./briefDay";

test("08:00 India time on 12 Dec is about 11 Dec", () => {
  assert.equal(briefDayOf("2026-12-12T02:30:00.000Z"), "2026-12-11");
});

test("00:30 India time on 12 Dec is about 11 Dec, never the half day", () => {
  assert.equal(briefDayOf("2026-12-11T19:00:00.000Z"), "2026-12-11");
});

test("23:30 India time on 11 Dec is about 10 Dec", () => {
  assert.equal(briefDayOf("2026-12-11T18:00:00.000Z"), "2026-12-10");
});

test("the same weekday a week before", () => {
  assert.equal(briefWeekBefore("2026-12-11"), "2026-12-04");
  assert.equal(briefWeekBefore("2027-01-03"), "2026-12-27");
});

test("the page title", () => {
  assert.equal(briefTitleOf("2026-12-10"), "Thu 10 Dec");
  assert.equal(briefTitleOf("2027-01-03"), "Sun 3 Jan");
});
