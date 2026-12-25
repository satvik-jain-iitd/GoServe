import { test } from "node:test";
import assert from "node:assert/strict";
import type { DecisionLine } from "./diary";
import { NUDGE_PARAMS } from "./nudge.params";
import type { NudgePeak } from "./nudgePeakShare";
import { nudgeScore, type NudgeLaterOrder } from "./nudgeScore";

let n = 0;
const line = (x: { shown?: boolean; show?: boolean; answer?: string; kind?: DecisionLine["kind"]; at?: string } = {}): DecisionLine => ({
  id: `l${n++}`, kind: x.kind ?? "nudge", at: x.at ?? "2026-12-11T07:20:00.000Z", seen: {}, ruleVersion: "nudge@1",
  chose: { show: x.show ?? true, shown: x.shown ?? true },
  ...(x.answer ? { outcome: { answer: x.answer }, outcomeAt: "2026-12-11T07:25:00.000Z" } : {}),
});
const rep = (k: number, x: Parameters<typeof line>[0]) => Array.from({ length: k }, () => line(x));
const DAY_LATER = "2026-12-12T07:20:00.000Z";

test("take rate and left rate of shown nudges", () => {
  const s = nudgeScore([...rep(3, { answer: "took_later" }), ...rep(5, { answer: "took_now" }), ...rep(2, { answer: "left" })], [], null, DAY_LATER, NUDGE_PARAMS);
  assert.deepEqual([s.shown, s.tookLater, s.tookNow, s.left, s.takeRate, s.leftRate, s.wouldNudge], [10, 3, 5, 2, 0.3, 0.2, 0]);
});

test("a later order outside its window", () => {
  const o = (d: string | null): NudgeLaterOrder => ({ deliverFrom: "2026-12-11T14:00:00+05:30", deliveredAt: d && `2026-12-11T${d}:00+05:30` });
  const s = nudgeScore([], [o("14:20"), o("14:29"), o("14:41"), o(null), o("13:55")], null, DAY_LATER, NUDGE_PARAMS);
  assert.deepEqual([s.laterOrders, s.outsideWindow], [5, 2]);
});

test("a silent watch has no take rate", () => {
  const peak: NudgePeak = { share: 0.31, from: "2026-12-11T13:00:00+05:30", to: "2026-12-11T13:30:00+05:30", peak: 31, total: 100 };
  const s = nudgeScore(rep(12, { shown: false }), [], peak, DAY_LATER, NUDGE_PARAMS);
  assert.deepEqual([s.wouldNudge, s.shown, s.takeRate, s.leftRate, s.peakShare], [12, 0, null, null, 0.31]);
  assert.equal(nudgeScore([], [], null, DAY_LATER, NUDGE_PARAMS).peakShare, null);
});

test("an old unanswered line is left", () => {
  assert.equal(nudgeScore([line()], [], null, "2026-12-11T07:50:00.000Z", NUDGE_PARAMS).left, 1);
  assert.equal(nudgeScore([line()], [], null, "2026-12-11T07:49:00.000Z", NUDGE_PARAMS).left, 0);
  const other = nudgeScore([line({ kind: "roster" }), line({ show: false })], [], null, DAY_LATER, NUDGE_PARAMS);
  assert.deepEqual([other.shown, other.wouldNudge, other.left], [0, 0, 0]);
});
