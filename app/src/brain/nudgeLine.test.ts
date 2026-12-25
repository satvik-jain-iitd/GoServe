import { test } from "node:test";
import assert from "node:assert/strict";
import type { DecisionLine } from "./diary";
import { nudge, type NudgeSeen } from "./nudge";
import { NUDGE_PARAMS } from "./nudge.params";
import { nudgeAnswer, nudgeLine } from "./nudgeLine";

const ID = "nudge:k1:2026-12-11T07:20:00.000Z";
const SEEN: NudgeSeen = {
  now: "2026-12-11T07:20:00.000Z", kitchenId: "k1", rush: "rush", cartForNow: true, shownToday: 0,
  slots: [{ from: "2026-12-11T13:30:00+05:30", to: "2026-12-11T14:00:00+05:30", room: 0 }, { from: "2026-12-11T14:00:00+05:30", to: "2026-12-11T14:30:00+05:30", room: 2 }],
};
const line = () => nudgeLine(ID, SEEN, nudge(SEEN, NUDGE_PARAMS), false) as DecisionLine;

test("a silent nudge line", () => {
  const l = line();
  assert.deepEqual([l.id, l.kind, l.kitchenId, l.at, l.ruleVersion], [ID, "nudge", "k1", "2026-12-11T07:20:00.000Z", "nudge@1"]);
  assert.deepEqual(l.seen, SEEN);
  assert.deepEqual(l.chose, { show: true, slotFrom: "2026-12-11T14:00:00+05:30", reason: "kitchen_full_now", shown: false });
});

test("took the later slot", () => {
  const l = nudgeAnswer(line(), { answer: "took_later", orderId: "o9" }, "2026-12-11T07:24:00.000Z", NUDGE_PARAMS) as DecisionLine;
  assert.deepEqual([l.outcome, l.outcomeAt], [{ answer: "took_later", orderId: "o9" }, "2026-12-11T07:24:00.000Z"]);
});

test("took now", () => {
  const l = nudgeAnswer(line(), { answer: "took_now", orderId: "o10" }, "2026-12-11T07:24:00.000Z", NUDGE_PARAMS) as DecisionLine;
  assert.deepEqual(l.outcome, { answer: "took_now", orderId: "o10" });
});

test("left after 30 minutes, not before", () => {
  const l = nudgeAnswer(line(), null, "2026-12-11T07:50:00.000Z", NUDGE_PARAMS) as DecisionLine;
  assert.deepEqual([l.outcome, l.outcomeAt], [{ answer: "left" }, "2026-12-11T07:50:00.000Z"]);
  assert.equal(nudgeAnswer(line(), null, "2026-12-11T07:49:00.000Z", NUDGE_PARAMS), null);
});

test("no phone in a line", () => {
  const bad = { ...SEEN, phone: "9800000010" } as never;
  assert.deepEqual(nudgeLine(ID, bad, nudge(SEEN, NUDGE_PARAMS), false), { refused: "personal_key:seen.phone" });
});
