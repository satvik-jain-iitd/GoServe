// 1-S17: one plain sentence for the morning page.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ForecastChose } from "./forecastLastWeek";
import { forecastSentence } from "./forecastSentence";

const G = (o: Partial<{ mid: number; days: number }> = {}): ForecastChose => ({ mid: 21, lo: 18, hi: 26, days: 4, used: [], left: [], ...o });

test("the plain sentence", () => {
  assert.equal(forecastSentence(G(), "2026-12-11T13", "k1"), "Tomorrow 13:00 at k1: about 21 orders (18 to 26), from 4 Fridays.");
});

test("half rounds up", () => {
  assert.match(forecastSentence(G({ mid: 20.5 }), "2026-12-11T13", "k1"), /about 21 orders/);
  assert.match(forecastSentence(G({ mid: 20.4 }), "2026-12-11T13", "k1"), /about 20 orders/);
});

test("not enough days", () => {
  assert.equal(forecastSentence({ none: "not_enough_days", lastWeek: 22 }, "2026-12-11T13", "k1"), "Tomorrow 13:00 at k1: last Friday had 22. Not enough days for an average yet.");
});

test("no history at all", () => {
  assert.equal(forecastSentence({ none: "no_last_week", lastWeek: null }, "2026-12-11T13", "k1"), "Tomorrow 13:00 at k1: no past Friday to go by yet.");
});

test("a special day ends with the label, one day is singular, and the hour is padded", () => {
  assert.ok(forecastSentence({ ...G(), special: "festival", label: "Special day. Plan by hand." }, "2026-12-11T13", "k1").endsWith(" Special day. Plan by hand."));
  assert.match(forecastSentence(G({ days: 1 }), "2026-12-11T13", "k1"), /from 1 Friday\.$/);
  assert.match(forecastSentence(G(), "2026-12-12T09", "k1"), /^Tomorrow 09:00 at k1: .* from 4 Saturdays\.$/);
});
