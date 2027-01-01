import { test } from "node:test";
import assert from "node:assert/strict";
import { shownSummary } from "./shownSummary";
import type { ShownLine } from "./shownLine";

const t = (hm: string) => `2026-12-11T${hm}:00+05:30`;
const line = (low: number | null, hm: string, orderId = "o1"): ShownLine => ({ orderId, at: t(hm), status: "preparing", low, high: low === null ? null : low + 10, floor: null, late: false, surface: "live" });
const three = [line(30, "13:00"), line(24, "13:10"), line(9, "13:25")];

test("the first and the last time we showed, and how many lines", () => {
  assert.deepEqual(shownSummary(three, "o1"), { first: { low: 30, at: t("13:00") }, last: { low: 9, at: t("13:25") }, count: 3 });
});

test("a first line with no number is skipped for first", () => {
  assert.deepEqual(shownSummary([line(null, "13:00"), line(28, "13:05")], "o1")?.first, { low: 28, at: t("13:05") });
});

test("no line for the order gives null", () => {
  assert.equal(shownSummary([], "o1"), null);
  assert.equal(shownSummary(three, "o2"), null);
});

test("lines in a mixed-up order give the same summary", () => {
  assert.deepEqual(shownSummary([three[2], three[0], three[1]], "o1"), shownSummary(three, "o1"));
});
