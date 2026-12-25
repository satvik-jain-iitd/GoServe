// 11-S26: the kitchen's daily hours, turned into one open slot per India day.
import { test } from "node:test";
import assert from "node:assert/strict";
import { menuDaySlotsOf } from "./menuDaySlots";

const from = "2026-12-01T00:00:00+05:30", to = "2026-12-03T00:00:00+05:30";

test("two days, two slots", () => {
  assert.deepEqual(menuDaySlotsOf({ from, to, opensAt: "11:00", closesAt: "22:00" }), [
    { from: "2026-12-01T11:00:00+05:30", to: "2026-12-01T22:00:00+05:30" },
    { from: "2026-12-02T11:00:00+05:30", to: "2026-12-02T22:00:00+05:30" },
  ]);
});

test("a slot is cut to the window", () => {
  const r = menuDaySlotsOf({ from: "2026-12-01T15:00:00+05:30", to, opensAt: "11:00:00", closesAt: "22:00:00" });
  assert.equal(r?.[0].from, "2026-12-01T15:00:00+05:30");
  assert.equal(r?.length, 2);
});

test("past midnight ends the next day", () => {
  const r = menuDaySlotsOf({ from, to: "2026-12-02T00:00:00+05:30", opensAt: "18:00", closesAt: "02:00" });
  // The night of 30 Nov runs into the window's first two hours; it is real open time.
  assert.deepEqual(r, [
    { from: "2026-12-01T00:00:00+05:30", to: "2026-12-01T02:00:00+05:30" },
    { from: "2026-12-01T18:00:00+05:30", to: "2026-12-02T00:00:00+05:30" },
  ]);
  const r2 = menuDaySlotsOf({ from, to, opensAt: "18:00", closesAt: "02:00" });
  assert.deepEqual(r2?.[1], { from: "2026-12-01T18:00:00+05:30", to: "2026-12-02T02:00:00+05:30" });
});

test("a window that starts after midnight keeps the night before", () => {
  const r = menuDaySlotsOf({ from: "2026-12-02T01:00:00+05:30", to: "2026-12-02T12:00:00+05:30", opensAt: "18:00", closesAt: "02:00" });
  assert.deepEqual(r, [{ from: "2026-12-02T01:00:00+05:30", to: "2026-12-02T02:00:00+05:30" }]);
});

test("no hours is null", () => {
  assert.equal(menuDaySlotsOf({ from, to, opensAt: null, closesAt: "22:00" }), null);
  assert.equal(menuDaySlotsOf({ from, to, opensAt: "11:00", closesAt: null }), null);
  assert.equal(menuDaySlotsOf({ from, to, opensAt: "late", closesAt: "22:00" }), null);
});
