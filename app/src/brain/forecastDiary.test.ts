// 1-S16: each evening's guess as a diary line, and the real demand as its outcome.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isDiaryRefused, type DecisionLine } from "./diary";
import { diaryCheck } from "./diaryCheck";
import type { ForecastDemandRow } from "./forecastDemand";
import { forecastDiaryLine, forecastDiaryOutcome } from "./forecastDiary";
import type { ForecastChose } from "./forecastLastWeek";

const USED = [{ day: "2026-11-13", demand: 18 }, { day: "2026-11-20", demand: 22 }, { day: "2026-11-27", demand: 20 }, { day: "2026-12-04", demand: 26 }];
const D = { chose: { mid: 21, lo: 18, hi: 26, days: 4, used: USED, left: [] } as ForecastChose, ruleVersion: "median_4wk@1" };
const AT = "2026-12-10T21:00:00+05:30";
const X = { kitchenId: "k1", slot: "2026-12-11T13", of: "orders" as const, at: AT, paramsVersion: "forecast@1" };
const line = (o: Partial<typeof X> = {}, d = D) => forecastDiaryLine(d, { ...X, ...o }) as DecisionLine;

test("the line of a guess", () => {
  const l = line();
  assert.deepEqual([l.kind, l.kitchenId, l.at, "orderId" in l, l.ruleVersion], ["forecast", "k1", AT, false, "median_4wk@1"]);
  assert.deepEqual(l.chose, { mid: 21, lo: 18, hi: 26, days: 4 });
  assert.deepEqual(l.seen, { slot: "2026-12-11T13", of: "orders", params: "forecast@1", used: USED, left: [] });
  assert.deepEqual(diaryCheck(l), []);
});

test("a no guess line keeps its reason", () => {
  assert.deepEqual(line({}, { chose: { none: "not_enough_days", lastWeek: 22 }, ruleVersion: "median_4wk@1" }).chose, { none: "not_enough_days", lastWeek: 22 });
});

test("a special day is kept in seen and chose", () => {
  const l = line({}, { chose: { mid: 21, lo: 18, hi: 26, days: 3, used: USED.slice(1), left: [{ day: "2026-11-13", why: "special" }], special: "exam", label: "Special day. Plan by hand." }, ruleVersion: "median_4wk@1" });
  assert.deepEqual(l.chose, { mid: 21, lo: 18, hi: 26, days: 3, special: "exam", label: "Special day. Plan by hand." });
  assert.deepEqual(l.seen.left, [{ day: "2026-11-13", why: "special" }]);
  assert.equal(l.seen.special, "exam");
});

test("the outcome is the real demand", () => {
  const real: ForecastDemandRow = { kitchenId: "k1", slot: "2026-12-11T13", of: "orders", sold: 24, demand: 24, mark: "sold" };
  const o = forecastDiaryOutcome(line(), real) as DecisionLine;
  assert.deepEqual([o.outcome, o.outcomeAt], [{ demand: 24, mark: "sold" }, "2026-12-11T08:30:00.000Z"]);
  assert.equal(isDiaryRefused(forecastDiaryOutcome(o, real)), true);
});

test("the id stays the same on a retry, and differs by slot", () => {
  assert.equal(line().id, line().id);
  assert.notEqual(line({ slot: "2026-12-11T14" }).id, line().id);
  assert.ok(line().id.startsWith("forecast:k1:"));
});
