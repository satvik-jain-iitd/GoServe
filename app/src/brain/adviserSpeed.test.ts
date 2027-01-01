import { test } from "node:test";
import assert from "node:assert/strict";
import { adviserSpeedOf } from "./adviserSpeed";
import type { DecisionLine } from "./diary";

const line = (ms?: number, status = "ok"): DecisionLine => ({
  id: "d", kind: "ready_time", at: "2026-12-01T10:00:00Z", seen: {}, ruleVersion: "r@1", chose: {},
  ...(ms === undefined ? {} : { shadow: { adviser: "fake", version: "1", chose: { status }, ms } }),
});

test("the middle and the slow end", () => {
  const lines = [400, 100, 2000, 300, 200].map((ms) => line(ms));
  const s = adviserSpeedOf(lines, 1500);
  assert.equal(s.median, 300);
  assert.equal(s.p95, 2000);
  assert.equal(lines[0].shadow?.ms, 400); // the input keeps its order
});

test("answers over the limit are counted", () => {
  const s = adviserSpeedOf([100, 200, 300, 400, 2000].map((ms, i) => line(ms, i === 4 ? "timeout" : "ok")), 1500);
  assert.equal(s.over, 1);
  assert.equal(s.of, 5);
  assert.equal(adviserSpeedOf([line(1500)], 1500).over, 0);
});

test("no shadow means no number, not 0", () => {
  assert.deepEqual(adviserSpeedOf([line(), line()], 1500), { median: null, p95: null, over: 0, of: 0 });
});

test("an even count takes the mean of the middle two", () => {
  assert.equal(adviserSpeedOf([100, 200, 300, 400].map((ms) => line(ms)), 1500).median, 250);
});
