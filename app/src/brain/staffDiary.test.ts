import { test } from "node:test";
import assert from "node:assert/strict";
import { staffDiaryLine } from "./staffDiary";
import { isDiaryRefused, type DecisionLine } from "./diary";
import { diaryGuard } from "./diaryGuard";
import { diaryCheck } from "./diaryCheck";

const NOW = "2026-12-11T22:00:00+05:30";
const rows = [{ slot: "2026-12-12T13", ordersExpected: 21, staff: 3 }, { slot: "2026-12-12T14", ordersExpected: 9, staff: 2 }];
const x = (o: Partial<Parameters<typeof staffDiaryLine>[0]> = {}) => ({ now: NOW, kitchenId: "k1", day: "2026-12-12", rows, ruleVersion: "staff_autopilot@1", ...o });
const line = (): DecisionLine => {
  const l = staffDiaryLine(x());
  assert.ok(!isDiaryRefused(l));
  return l;
};

test("a roster line for the kitchen", () => {
  const l = line();
  assert.equal(l.kind, "roster");
  assert.equal(l.kitchenId, "k1");
  assert.equal(l.ruleVersion, "staff_autopilot@1");
  assert.equal(l.id, "roster:k1:2026-12-11T16:30:00.000Z");
  assert.equal(l.at, NOW);
});

test("seen holds orders, chose holds staff", () => {
  const l = line();
  assert.deepEqual(l.seen, { now: NOW, day: "2026-12-12", ordersPerHour: { "2026-12-12T13": 21, "2026-12-12T14": 9 } });
  assert.deepEqual(l.chose, { staffPerHour: { "2026-12-12T13": 3, "2026-12-12T14": 2 } });
});

test("no person in it", () => {
  const l = line();
  assert.deepEqual(diaryGuard(l), []);
  assert.deepEqual(diaryCheck(l), []);
  assert.ok(!JSON.stringify(l).includes("staffId"));
});

test("an empty rule version is refused", () => {
  assert.deepEqual(staffDiaryLine(x({ ruleVersion: "" })), { refused: "rule_version_missing" });
});
