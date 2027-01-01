import { test } from "node:test";
import assert from "node:assert/strict";
import { factAt, type FactAsk } from "./factAt";
import type { ChangeLine } from "./changeLine";

const START = "2026-11-20T00:00:00+05:30";
const line = (old: number, nu: number, at: string): ChangeLine => ({ thing: "dish", id: "d1", field: "price_paise", old, new: nu, at, role: "admin" });
const lines = [line(12000, 13000, "2026-12-01T10:00:00+05:30")];
const ask = (at: string): FactAsk => ({ thing: "dish", id: "d1", field: "price_paise", at, logStart: START });

test("before the change, the fact is the old value", () => {
  assert.equal(factAt(lines, ask("2026-11-30T13:00:00+05:30")), 12000);
});

test("at or after the change, the fact is the new value", () => {
  assert.equal(factAt(lines, ask("2026-12-01T10:00:00+05:30")), 13000);
  assert.equal(factAt(lines, ask("2026-12-05T13:00:00+05:30")), 13000);
});

test("before the log began the answer is null: nothing was written down", () => {
  assert.equal(factAt(lines, ask("2026-11-10T13:00:00+05:30")), null);
});

test("no line for the thing gives null, never a guess", () => {
  assert.equal(factAt([], ask("2026-12-05T13:00:00+05:30")), null);
  assert.equal(factAt([{ ...lines[0], id: "d2" }], ask("2026-12-05T13:00:00+05:30")), null);
});

test("lines in a mixed-up order give the same answers as lines in time order", () => {
  const two = [line(12000, 13000, "2026-12-01T10:00:00+05:30"), line(13000, 14000, "2026-12-03T10:00:00+05:30")];
  const mixed = [two[1], two[0]];
  for (const at of ["2026-11-30T13:00:00+05:30", "2026-12-02T13:00:00+05:30", "2026-12-04T13:00:00+05:30"]) {
    assert.equal(factAt(mixed, ask(at)), factAt(two, ask(at)), at);
  }
  assert.equal(factAt(mixed, ask("2026-11-30T13:00:00+05:30")), 12000);
});
