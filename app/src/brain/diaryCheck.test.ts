// F2-S04: check a line before it is kept.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaryCheck } from "./diaryCheck";
import type { DecisionLine } from "./diary";

const line = (o: Record<string, unknown> = {}) => ({
  id: "rider_choice:o-101:2026-12-11T07:10:00.000Z",
  kind: "rider_choice",
  at: "2026-12-11T07:10:00.000Z",
  orderId: "o-101",
  kitchenId: "k-1",
  seen: { riders: [{ id: "r1", free: true, distanceM: 400, trips: 2 }, { id: "r2", free: true, distanceM: 900, trips: 1 }] },
  ruleVersion: "rider_fewest_trips@3",
  chose: { riderId: "r2", chance: 1 },
  ...o,
}) as DecisionLine;

test("a good line has no problem", () => {
  assert.deepEqual(diaryCheck(line()), []);
  assert.deepEqual(diaryCheck(line({ outcome: { late: false }, outcomeAt: "2026-12-11T07:36:00.000Z" })), []);
});

test("a time that is not ISO is caught", () => {
  assert.ok(diaryCheck(line({ at: "11 Dec, 12:40" })).includes("at_not_iso"));
});

test("an empty seen or chose is caught", () => {
  assert.ok(diaryCheck(line({ seen: {} })).includes("seen_empty"));
  assert.ok(diaryCheck(line({ chose: {} })).includes("chose_empty"));
});

test("an outcome needs its time, after the decision", () => {
  assert.ok(diaryCheck(line({ outcome: { late: false } })).includes("outcome_time_missing"));
  assert.ok(diaryCheck(line({ outcome: { late: false }, outcomeAt: "2026-12-11T07:05:00.000Z" })).includes("outcome_before_decision"));
});

test("every fault is listed at once", () => {
  assert.deepEqual(diaryCheck(line({ kind: "price", chose: {}, ruleVersion: "v1" })).sort(), ["chose_empty", "rule_version_bad", "unknown_kind"]);
  assert.deepEqual(diaryCheck(line({ ruleVersion: "" })), ["rule_version_missing"]);
});

test("a value that is not an object never throws", () => {
  for (const x of [null, undefined, 3, "line", []]) assert.deepEqual(diaryCheck(x), ["not_a_line"]);
});
