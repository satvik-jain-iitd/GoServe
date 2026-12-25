import { test } from "node:test";
import assert from "node:assert/strict";
import { shiftGaps, type ShiftPlan } from "./shiftGaps";

/** An end hour below the start hour moves to the next day. */
const sh = (id: string, from: string, to: string, day = "12"): ShiftPlan => ({
  staffId: id,
  start: `2026-12-${day}T${from}:00+05:30`,
  end: `2026-12-${to < from ? String(Number(day) + 1) : day}T${to}:00+05:30`,
});
const day = [sh("s2", "12:00", "20:00"), sh("s1", "10:00", "16:00")];

test("a short hour", () => {
  assert.deepEqual(shiftGaps(day, [{ slot: "2026-12-12T13", staff: 3 }]), { hours: [{ slot: "2026-12-12T13", need: 3, on: ["s1", "s2"], short: 1, over: 0 }], problems: [] });
});

test("a short evening", () => {
  const h = shiftGaps(day, [{ slot: "2026-12-12T17", staff: 2 }]).hours[0];
  assert.deepEqual(h.on, ["s2"]);
  assert.equal(h.short, 1);
});

test("just enough", () => {
  const h = shiftGaps([sh("s1", "10:00", "16:00"), sh("s3", "11:00", "15:00")], [{ slot: "2026-12-12T11", staff: 2 }]).hours[0];
  assert.equal(h.short, 0);
  assert.equal(h.over, 0);
});

test("more on shift than needed is over", () => {
  assert.equal(shiftGaps(day, [{ slot: "2026-12-12T13", staff: 1 }]).hours[0].over, 1);
});

test("a shift that covers only part of an hour is not on in that hour", () => {
  const h = shiftGaps([{ staffId: "s5", start: "2026-12-12T10:00:00+05:30", end: "2026-12-12T13:30:00+05:30" }], [{ slot: "2026-12-12T13", staff: 1 }]).hours[0];
  assert.deepEqual(h.on, []);
  assert.equal(h.short, 1);
});

test("a shift past midnight", () => {
  const slots = ["18", "19", "20", "21", "22", "23"].map((h) => `2026-12-12T${h}`).concat(["2026-12-13T00", "2026-12-13T01"]);
  const r = shiftGaps([sh("s4", "18:00", "02:00")], slots.map((slot) => ({ slot, staff: 1 })));
  assert.deepEqual(r.hours.map((h) => h.on), slots.map(() => ["s4"]));
  assert.deepEqual(r.problems, []);
  assert.deepEqual(shiftGaps([sh("s4", "18:00", "02:00")], [{ slot: "2026-12-13T02", staff: 1 }]).hours[0].on, []);
});

test("no name, no phone", () => {
  const r = shiftGaps([...day, { staffId: "s9", start: "2026-12-12T10:00:00+05:30", end: "2026-12-12T10:00:00+05:30" }], [{ slot: "2026-12-12T13", staff: 3 }]);
  const keys = new Set<string>();
  JSON.stringify(r, (k, v) => { if (k && Number.isNaN(Number(k))) keys.add(k); return v; });
  assert.deepEqual([...keys].sort(), ["hours", "need", "on", "over", "problems", "short", "slot"]);
  assert.deepEqual(r.problems, ["s9: end is not after start"]);
  assert.deepEqual(r.hours[0].on, ["s1", "s2"]);
});
