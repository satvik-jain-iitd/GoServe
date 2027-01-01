// F2-S13: count how full the diary is.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaryCoverage } from "./diaryCoverage";
import type { DecisionKind, DecisionLine } from "./diary";

const ids = Array.from({ length: 10 }, (_, i) => `o-${101 + i}`);
const line = (kind: DecisionKind, orderId: string, o: Partial<DecisionLine> = {}): DecisionLine => ({
  id: `${kind}:${orderId}`, kind, at: "2026-12-11T07:10:00.000Z", orderId, seen: { x: 1 },
  ruleVersion: "rider_fewest_trips@3", chose: { riderId: "r1" }, ...o,
});
const done = { outcome: { endedAs: "delivered" }, outcomeAt: "2026-12-11T07:40:00.000Z" };
const rowOf = (rows: ReturnType<typeof diaryCoverage>, kind: DecisionKind) => rows.find((r) => r.kind === kind);

test("nine of ten with a rider line, six with an outcome", () => {
  const lines = ids.slice(0, 9).map((id, i) => line("rider_choice", id, i < 6 ? done : {}));
  assert.deepEqual(rowOf(diaryCoverage(ids, lines), "rider_choice"),
    { kind: "rider_choice", orders: 10, lines: 9, withOutcome: 6, versionUnknown: 0, full: 6, share: 0.6, missing: ["o-110"] });
});

test("no promise line", () => {
  const row = rowOf(diaryCoverage(ids, [line("rider_choice", "o-101")]), "promise");
  assert.equal(row?.lines, 0);
  assert.equal(row?.orders, 10);
  assert.deepEqual(row?.missing, ids);
});

test("two runs for one order count once", () => {
  const lines = [line("rider_choice", "o-101"), line("rider_choice", "o-101", { at: "2026-12-11T07:11:00.000Z", ...done })];
  const row = rowOf(diaryCoverage(["o-101"], lines), "rider_choice");
  assert.equal(row?.lines, 1);
  assert.equal(row?.full, 1);
});

test("old version lines are kept apart", () => {
  const lines = ids.slice(0, 3).map((id) => line("rider_choice", id, { ruleVersion: "rider_rules_v2@unknown", ...done }));
  const row = rowOf(diaryCoverage(ids.slice(0, 3), lines), "rider_choice");
  assert.equal(row?.versionUnknown, 3);
  assert.equal(row?.full, 0);
});

test("lines with no order or for another order are not counted", () => {
  const lines = [line("rider_choice", "o-999", done), line("rider_choice", "o-101", { orderId: undefined, ...done })];
  assert.equal(rowOf(diaryCoverage(["o-101"], lines), "rider_choice")?.lines, 0);
});

test("no orders, no division", () => {
  const rows = diaryCoverage([], []);
  assert.deepEqual(rows.map((r) => r.kind), ["rider_choice", "promise", "kitchen_pick", "ready_time"]);
  for (const r of rows) assert.deepEqual([r.orders, r.lines, r.share], [0, 0, null]);
});
