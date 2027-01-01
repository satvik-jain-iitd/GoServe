// F2-S01: the shape of a diary line, and its one maker.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaryLine, diaryWholeMinutes, DECISION_KINDS, isDiaryRefused, type DiaryLineInput } from "./diary";

const input = (o: Partial<DiaryLineInput> = {}): DiaryLineInput => ({
  id: "rider_choice:o-101:2026-12-11T07:10:00.000Z",
  kind: "rider_choice",
  at: "2026-12-11T07:10:00.000Z",
  orderId: "o-101",
  kitchenId: "k-1",
  seen: { riders: [{ id: "r1", free: true, distanceM: 400, trips: 2 }, { id: "r2", free: true, distanceM: 900, trips: 1 }] },
  ruleVersion: "rider_fewest_trips@3",
  chose: { riderId: "r2", chance: 1 },
  ...o,
});

test("diaryLine keeps each given value and adds no outcome and no shadow", () => {
  const line = diaryLine(input());
  assert.deepEqual(line, input());
  assert.equal("outcome" in line, false);
  assert.equal("shadow" in line, false);
});

test("the line keeps its own copy of seen", () => {
  const i = input();
  const line = diaryLine(i);
  (i.seen.riders as unknown[]).length = 0;
  assert.ok(!isDiaryRefused(line));
  assert.equal((line.seen.riders as unknown[]).length, 2);
});

test("an unknown kind is refused", () => {
  assert.deepEqual(diaryLine(input({ kind: "price" })), { refused: "unknown_kind" });
  assert.equal(DECISION_KINDS.length, 9);
});

test("an empty rule version is refused", () => {
  assert.deepEqual(diaryLine(input({ ruleVersion: "" })), { refused: "rule_version_missing" });
});

test("no order or kitchen means no orderId or kitchenId key", () => {
  const line = diaryLine(input({ orderId: undefined, kitchenId: undefined }));
  assert.equal("orderId" in line, false);
  assert.equal("kitchenId" in line, false);
});

test("whole minutes round down", () => {
  assert.equal(diaryWholeMinutes("2026-12-11T07:00:00Z", "2026-12-11T07:36:59Z"), 36);
});
