import { test } from "node:test";
import assert from "node:assert/strict";
import { changeSpans, type SpanAsk } from "./changeSpans";
import type { ChangeLine } from "./changeLine";

const t = (hm: string) => `2026-12-11T${hm}:00+05:30`;
const rider = (online: boolean, hm: string): ChangeLine => ({ thing: "rider", id: "r1", field: "online", old: !online, new: online, at: t(hm), role: "rider" });
const online: SpanAsk = { thing: "rider", id: "r1", field: "online", on: true, until: t("18:00") };

test("online at 12:00 and offline at 14:30 is one span of 150 minutes", () => {
  assert.deepEqual(changeSpans([rider(true, "12:00"), rider(false, "14:30")], online), [{ from: t("12:00"), to: t("14:30"), minutes: 150, open: false }]);
});

test("online at 17:00 with no offline line is one open span of 60 minutes up to 18:00", () => {
  assert.deepEqual(changeSpans([rider(true, "17:00")], online), [{ from: t("17:00"), to: t("18:00"), minutes: 60, open: true }]);
});

test("a dish sold out at 13:00 and back at 13:45 is one sold-out span of 45 minutes", () => {
  const dish = (available: boolean, hm: string): ChangeLine => ({ thing: "dish", id: "d1", field: "available", old: !available, new: available, at: t(hm), role: "kitchen" });
  const spans = changeSpans([dish(true, "13:45"), dish(false, "13:00")], { thing: "dish", id: "d1", field: "available", on: false, until: t("18:00") });
  assert.equal(spans.length, 1);
  assert.equal(spans[0].minutes, 45);
});

test("two online lines in a row make one span that starts at the first", () => {
  const spans = changeSpans([rider(true, "12:00"), rider(true, "12:20"), rider(false, "13:00")], online);
  assert.equal(spans.length, 1);
  assert.equal(spans[0].from, t("12:00"));
});

test("no line gives an empty list", () => {
  assert.deepEqual(changeSpans([], online), []);
});
