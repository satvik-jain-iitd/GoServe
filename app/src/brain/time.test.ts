import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, isIsoTime, istDayOf, istHourOf, istWeekdayOf, minutesBetween, slotKeyOf, slotOf, slotsOfDay } from "./time";

test("a UTC evening time is the next India day", () => {
  assert.equal(istDayOf("2026-12-11T19:00:00.000Z"), "2026-12-12");
  assert.equal(istDayOf("2026-12-11T18:29:59.000Z"), "2026-12-11");
});

test("the India hour and weekday of a time", () => {
  assert.equal(istHourOf("2026-12-11T07:30:00.000Z"), 13);
  assert.equal(istWeekdayOf("2026-12-11T07:30:00.000Z"), 5);
  assert.equal(istWeekdayOf("2026-12-12T19:00:00Z"), 0);
});

test("minutes between two times, with a sign", () => {
  assert.equal(minutesBetween("2026-12-11T13:00:00+05:30", "2026-12-11T13:41:30+05:30"), 41.5);
  assert.equal(minutesBetween("2026-12-11T13:41:30+05:30", "2026-12-11T13:00:00+05:30"), -41.5);
});

test("only a full ISO time with a zone is a time", () => {
  assert.equal(isIsoTime("yesterday"), false);
  assert.equal(isIsoTime("2026-12-11"), false);
  assert.equal(isIsoTime(12), false);
  assert.equal(isIsoTime("2026-12-11T13:05:00+05:30"), true);
  assert.equal(isIsoTime("2026-12-11T07:30:00.000Z"), true);
});

test("the slot key of a time is its India day and hour", () => {
  assert.equal(slotKeyOf("2026-12-12T07:30:00Z"), "2026-12-12T13");
  assert.equal(slotKeyOf("2026-12-11T18:30:00Z"), "2026-12-12T00");
});

test("a slot runs one India hour, from included, to not", () => {
  assert.deepEqual(slotOf("2026-12-12T13"), { key: "2026-12-12T13", day: "2026-12-12", hour: 13, from: "2026-12-12T07:30:00.000Z", to: "2026-12-12T08:30:00.000Z" });
});

test("a day has 24 slots in order", () => {
  const s = slotsOfDay("2026-12-12");
  assert.equal(s.length, 24);
  assert.ok(s[0].key.endsWith("T00"));
  assert.ok(s[23].key.endsWith("T23"));
  assert.equal(s[0].from, "2026-12-11T18:30:00.000Z");
});

test("adding days crosses a month and a year", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-12-31", -31), "2026-11-30");
});
