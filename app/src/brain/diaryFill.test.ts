// F2-S10: fill the outcome of a line from its order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaryFill } from "./diaryFill";
import { riderChoiceOutcome } from "./riderChoiceOutcome";
import { orderEndOutcome } from "./orderEndOutcome";
import { readyTimeOutcome } from "./readyTimeOutcome";
import type { DecisionKind, DecisionLine, DiaryOrderFacts } from "./diary";

const T = (hms: string) => `2026-12-11T${hms}Z`;
const line = (kind: DecisionKind, chose: Record<string, unknown>, o: Partial<DecisionLine> = {}): DecisionLine => ({
  id: `${kind}:o-101:2026-12-11T07:10:00.000Z`, kind, at: "2026-12-11T07:10:00.000Z", orderId: "o-101",
  seen: { x: 1 }, ruleVersion: "some_rule@1", chose, ...o,
});
const facts = (o: Partial<DiaryOrderFacts> = {}): DiaryOrderFacts => ({
  orderId: "o-101", placedAt: T("07:00:00"), acceptedAt: T("07:02:00"), readyAt: T("07:24:00"),
  pickedUpAt: T("07:28:00"), deliveredAt: T("07:36:00"), promisedAt: T("07:45:00"), riderId: "r2", ...o,
});

test("a rider line gets its outcome at the time the order ended", () => {
  const l = line("rider_choice", { riderId: "r2" });
  const got = diaryFill(l, facts());
  assert.deepEqual(got.outcome, riderChoiceOutcome(l.chose, facts()));
  assert.equal(got.outcomeAt, "2026-12-11T07:36:00.000Z");
});

test("promise and kitchen pick lines get the order end", () => {
  assert.deepEqual(diaryFill(line("promise", { promisedMin: 45 }), facts()).outcome, orderEndOutcome(facts()));
  assert.deepEqual(diaryFill(line("kitchen_pick", { kitchenId: "k-1" }), facts()).outcome, orderEndOutcome(facts()));
});

test("a ready time line gets the ready maths", () => {
  const l = line("ready_time", { readyMin: 15 });
  assert.deepEqual(diaryFill(l, facts()).outcome, readyTimeOutcome(l.chose, facts()));
});

test("a cancel is the end time when there is no door time", () => {
  const f = facts({ deliveredAt: undefined, cancelledAt: T("07:40:00") });
  assert.equal(diaryFill(line("promise", { promisedMin: 45 }), f).outcomeAt, "2026-12-11T07:40:00.000Z");
});

test("open orders, filled lines and other orders stay as they were", () => {
  const l = line("rider_choice", { riderId: "r2" });
  assert.equal(diaryFill(l, facts({ deliveredAt: undefined })), l);
  const filled = line("rider_choice", { riderId: "r2" }, { outcome: { endedAs: "delivered" }, outcomeAt: T("07:30:00") });
  assert.equal(diaryFill(filled, facts()), filled);
  assert.equal(diaryFill(l, facts({ orderId: "o-999" })), l);
  assert.equal(diaryFill(l, facts({ deliveredAt: "11 Dec, 12:40" })), l);
});

test("a kind with no outcome rule stays as it was", () => {
  const l = line("forecast", { mid: 12 }, { orderId: undefined, kitchenId: "k-1" });
  assert.equal(diaryFill(l, facts()), l);
});
