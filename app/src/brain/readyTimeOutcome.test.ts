// F2-S09: what happened after a ready-time guess.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimeOutcome } from "./readyTimeOutcome";
import type { DiaryOrderFacts } from "./diary";

const T = (hms: string) => `2026-12-11T${hms}Z`;
const facts = (o: Partial<DiaryOrderFacts> = {}): DiaryOrderFacts => ({
  orderId: "o-101", placedAt: T("07:00:00"), acceptedAt: T("07:02:00"), readyAt: T("07:24:00"), ...o,
});
const chose = { readyMin: 15, from: "default" };

test("ready late by seven", () => {
  assert.deepEqual(readyTimeOutcome(chose, facts()), { guessedMin: 15, tookMin: 22, errorMin: 7 });
});

test("ready early", () => {
  assert.deepEqual(readyTimeOutcome(chose, facts({ readyAt: T("07:12:00") })), { guessedMin: 15, tookMin: 10, errorMin: -5 });
});

test("a cancel before ready is not a miss", () => {
  const o = readyTimeOutcome(chose, facts({ readyAt: undefined, cancelledAt: T("07:08:00") }));
  assert.deepEqual(o, { endedAs: "cancelled" });
});

test("not ready yet, or no guess, gives no outcome", () => {
  assert.equal(readyTimeOutcome(chose, facts({ readyAt: undefined })), null);
  assert.equal(readyTimeOutcome({ readyMin: "15" }, facts()), null);
  assert.equal(readyTimeOutcome(chose, facts({ acceptedAt: undefined })), null);
});
