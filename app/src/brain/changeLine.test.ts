import { test } from "node:test";
import assert from "node:assert/strict";
import { changeLine, type ChangeLineInput } from "./changeLine";

const AT = "2026-12-11T13:05:00+05:30";
const input = (o: Partial<ChangeLineInput> = {}): ChangeLineInput => ({ thing: "dish", id: "d1", field: "price_paise", old: 12000, new: 13000, at: AT, role: "admin", ...o });

test("a change line holds the 7 values it was given and nothing else", () => {
  assert.deepEqual(changeLine(input()), { thing: "dish", id: "d1", field: "price_paise", old: 12000, new: 13000, at: AT, role: "admin" });
});

test("all 6 known pairs with a real change are accepted", () => {
  const pairs: [ChangeLineInput["thing"], string, unknown, unknown][] = [
    ["kitchen", "open", true, false], ["kitchen", "opens_at", "09:00", "10:00"], ["kitchen", "closes_at", "22:00", "23:00"],
    ["dish", "available", true, false], ["dish", "price_paise", 12000, 13000], ["rider", "online", false, true],
  ];
  for (const [thing, field, old, nu] of pairs) assert.notEqual(changeLine(input({ thing, field, old, new: nu } as Partial<ChangeLineInput>)), null, `${thing}.${field}`);
});

test("no change is not a line", () => {
  assert.equal(changeLine(input({ thing: "dish", field: "available", old: true, new: true })), null);
});

test("a field that belongs to another thing is not a line (online is a rider's)", () => {
  assert.equal(changeLine(input({ thing: "kitchen", field: "online", old: false, new: true })), null);
});

test("a time that is not an ISO time is not a line", () => {
  assert.equal(changeLine(input({ at: "yesterday" })), null);
});
