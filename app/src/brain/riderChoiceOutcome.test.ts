// F2-S07: what happened after a rider choice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { riderChoiceOutcome } from "./riderChoiceOutcome";
import type { DiaryOrderFacts } from "./diary";

const T = (hms: string) => `2026-12-11T${hms}Z`;
const facts = (o: Partial<DiaryOrderFacts> = {}): DiaryOrderFacts => ({
  orderId: "o-101", placedAt: T("07:00:00"), readyAt: T("07:10:00"), pickedUpAt: T("07:19:00"),
  deliveredAt: T("07:36:00"), promisedAt: T("07:45:00"), riderId: "r2", ...o,
});
const chose = { riderId: "r2" };

test("a delivered order gives its minutes, on time, rider kept", () => {
  assert.deepEqual(riderChoiceOutcome(chose, facts()), { endedAs: "delivered", readyToPickupMin: 9, pickupToDoorMin: 17, late: false, lateByMin: 0, riderKept: true });
});

test("a late door gives late and the minutes late", () => {
  const o = riderChoiceOutcome(chose, facts({ deliveredAt: T("07:52:00") }));
  assert.equal(o?.late, true);
  assert.equal(o?.lateByMin, 7);
});

test("another rider delivered", () => {
  assert.equal(riderChoiceOutcome(chose, facts({ riderId: "r5" }))?.riderKept, false);
});

test("a missing time leaves its field out", () => {
  assert.deepEqual(riderChoiceOutcome(chose, facts({ readyAt: undefined, promisedAt: undefined, riderId: undefined })), { endedAs: "delivered", pickupToDoorMin: 17 });
});

test("a cancel before pick up", () => {
  const f = facts({ pickedUpAt: undefined, deliveredAt: undefined, cancelledAt: T("07:15:00"), cancelledBy: "kitchen" });
  assert.deepEqual(riderChoiceOutcome(chose, f), { endedAs: "cancelled", cancelledBy: "kitchen" });
});

test("an open order has no outcome yet", () => {
  assert.equal(riderChoiceOutcome(chose, facts({ deliveredAt: undefined })), null);
});
