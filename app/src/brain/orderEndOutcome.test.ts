// F2-S08: how the order ended, for the promise and the kitchen pick.
import { test } from "node:test";
import assert from "node:assert/strict";
import { orderEndOutcome } from "./orderEndOutcome";
import type { DiaryOrderFacts } from "./diary";

const T = (hms: string) => `2026-12-11T${hms}Z`;
const facts = (o: Partial<DiaryOrderFacts> = {}): DiaryOrderFacts => ({
  orderId: "o-101", placedAt: T("07:00:00"), promisedAt: T("07:45:00"), deliveredAt: T("07:36:59"), ...o,
});

test("on time, minutes round down", () => {
  assert.deepEqual(orderEndOutcome(facts()), { endedAs: "delivered", promisedMin: 45, tookMin: 36, late: false, lateByMin: 0 });
});

test("late by seven", () => {
  const o = orderEndOutcome(facts({ deliveredAt: T("07:52:00") }));
  assert.equal(o?.tookMin, 52);
  assert.equal(o?.late, true);
  assert.equal(o?.lateByMin, 7);
});

test("on the minute is on time (the coupon rule says after, not at)", () => {
  assert.equal(orderEndOutcome(facts({ deliveredAt: T("07:45:00") }))?.late, false);
});

test("with no promise there is no promisedMin and no late", () => {
  assert.deepEqual(orderEndOutcome(facts({ promisedAt: undefined })), { endedAs: "delivered", tookMin: 36 });
});

test("a kitchen cancel", () => {
  const o = orderEndOutcome(facts({ deliveredAt: undefined, cancelledAt: T("07:04:00"), cancelledBy: "kitchen" }));
  assert.deepEqual(o, { endedAs: "cancelled", cancelledBy: "kitchen", afterMin: 4 });
  assert.equal("late" in (o ?? {}), false);
});

test("an open order", () => {
  assert.equal(orderEndOutcome(facts({ deliveredAt: undefined })), null);
});
