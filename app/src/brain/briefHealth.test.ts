import { test } from "node:test";
import assert from "node:assert/strict";
import { BRIEF_CHECK_WORDS, briefHealthLines } from "./briefHealth";
import { BRIEF_PARAMS } from "./brief.params";
import { HEALTH_ORDER_CHECKS } from "./health";
import type { HealthSummary } from "./healthSummary";

const summary = (o: Partial<HealthSummary> = {}): HealthSummary => ({
  day: "2026-12-10", checkVersion: "data_health@1", ordersChecked: 40, ordersClean: 34, cleanShare: 0.85,
  perCheck: { ready_at_pickup: 3, ping_gap: 2 }, kitchens: [], ...o,
});
const night = (s: HealthSummary) => ({ source: "night" as const, run: { day: s.day, status: "ok" as const, summary: s, error: null } });

const TWO = [
  { text: "34 of 40 orders are clean (85%).", mark: "watch" },
  { text: "Most marked: Ready tapped at pick-up (3).", mark: "none" },
];

test("85% is watch and names the most marked check", () => {
  assert.deepEqual(briefHealthLines(night(summary()), BRIEF_PARAMS), TWO);
});

test("a clean day is one ok line", () => {
  assert.deepEqual(briefHealthLines(night(summary({ ordersClean: 39, cleanShare: 0.975, perCheck: { ping_gap: 1 } })), BRIEF_PARAMS), [
    { text: "39 of 40 orders are clean (98%).", mark: "ok" },
  ]);
});

test("below cleanBad is bad; a tie names the first check a-b-c", () => {
  const got = briefHealthLines(night(summary({ ordersClean: 30, cleanShare: 0.75, perCheck: { ping_gap: 4, no_pings: 4 } })), BRIEF_PARAMS);
  assert.deepEqual(got, [
    { text: "30 of 40 orders are clean (75%).", mark: "bad" },
    { text: "Most marked: No rider pings (4).", mark: "none" },
  ]);
});

test("a failed run is bad", () => {
  const h = { source: "night" as const, run: { day: "2026-12-10", status: "failed" as const, summary: null, error: "x" } };
  assert.deepEqual(briefHealthLines(h, BRIEF_PARAMS), [{ text: "The night check failed.", mark: "bad" }]);
});

test("no answer is bad, never 0% or 100%", () => {
  assert.deepEqual(briefHealthLines(null, BRIEF_PARAMS), [{ text: "The night check did not run.", mark: "bad" }]);
});

test("nothing to check is none, and a live summary reads the same", () => {
  assert.deepEqual(briefHealthLines(night(summary({ ordersChecked: 0, ordersClean: 0, cleanShare: null, perCheck: {} })), BRIEF_PARAMS), [
    { text: "No finished order to check.", mark: "none" },
  ]);
  assert.deepEqual(briefHealthLines({ source: "live", summary: summary() }, BRIEF_PARAMS), TWO);
});

test("every check has words", () => {
  for (const c of [...HEALTH_ORDER_CHECKS, "no_outcome" as const]) assert.ok(BRIEF_CHECK_WORDS[c], c);
});
