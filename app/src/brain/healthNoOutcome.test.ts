import { test } from "node:test";
import assert from "node:assert/strict";
import { healthNoOutcome } from "./healthNoOutcome";
import { HEALTH_PARAMS } from "./health.params";
import type { DecisionLine } from "./diary";

const line = (o: Partial<DecisionLine> = {}): DecisionLine => ({
  id: "rider_choice:o-103", kind: "rider_choice", at: "2026-12-09T13:00:00+05:30", orderId: "o-103",
  seen: { now: "2026-12-09T13:00:00+05:30" }, ruleVersion: "rider_rules_v2@1", chose: { riderId: "r-1" }, ...o,
});

test("a day-old line with no outcome is marked", () => {
  assert.deepEqual(healthNoOutcome([line()], "2026-12-10T13:30:00+05:30", HEALTH_PARAMS), [{
    check: "no_outcome", checkVersion: "data_health@1", day: "2026-12-09", orderId: "o-103", lineId: "rider_choice:o-103",
    spoils: ["decision_line"], teach: false, detail: { kind: "rider_choice", ageH: 24.5 },
  }]);
});

test("12 hours old is not marked yet", () => {
  assert.deepEqual(healthNoOutcome([line()], "2026-12-10T01:00:00+05:30", HEALTH_PARAMS), []);
});

test("a line with an outcome is never marked, even 10 days old", () => {
  assert.deepEqual(healthNoOutcome([line({ outcome: { tookMin: 30 } })], "2026-12-19T13:00:00+05:30", HEALTH_PARAMS), []);
});

test("exactly 24 h is not marked: age must be more than outcomeMaxH", () => {
  assert.deepEqual(healthNoOutcome([line()], "2026-12-10T13:00:00+05:30", HEALTH_PARAMS), []);
});

test("the India day of a late-night line, and its kitchen", () => {
  const got = healthNoOutcome([line({ at: "2026-12-09T19:00:00.000Z", kitchenId: "k-1" })], "2026-12-12T00:00:00.000Z", HEALTH_PARAMS);
  assert.equal(got[0].day, "2026-12-10");
  assert.equal(got[0].kitchenId, "k-1");
});

test("the same lines and the same now give the same answer", () => {
  const lines = [line(), line({ id: "b", outcome: { ok: 1 } })];
  assert.deepEqual(healthNoOutcome(lines, "2026-12-10T13:30:00+05:30", HEALTH_PARAMS), healthNoOutcome(lines, "2026-12-10T13:30:00+05:30", HEALTH_PARAMS));
});
