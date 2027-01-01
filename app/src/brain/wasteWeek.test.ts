import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteWeekOf } from "./wasteWeek";
import { WASTE_PARAMS } from "./waste.params";
import type { WasteDay, WasteDayRow } from "./wasteDay";

type R = { id: string; name: string; there: number | null; left: number | null; paise: number | null };
const rowOf = (r: R): WasteDayRow => ({
  dishId: r.id, dishName: r.name, there: r.there, countedLeft: r.left, note: r.there === null ? "not counted" : null,
  money: { totalPaise: r.paise },
} as unknown as WasteDayRow);
const dayOf = (day: string, rs: R[]): WasteDay => {
  const counted = rs.filter((r) => r.there !== null);
  const there = counted.reduce((s, r) => s + (r.there ?? 0), 0), countedLeft = counted.reduce((s, r) => s + (r.left ?? 0), 0);
  return { kitchenId: "k1", day, ruleVersion: "waste_ledger@1", rows: rs.map(rowOf), there, countedLeft, share: there > 0 ? countedLeft / there : null,
    goalMet: null, lostPaise: 0, notCounted: rs.length - counted.length, part: false, note: null };
};
const DAYS = ["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"];
const dalLeft = [5, 5, 5, 5, 5, 5, 4], riceLeft = [2, 2, 2, 2, 2, 2, 1];
const week = DAYS.map((d, i) => dayOf(d, [
  { id: "d-rice", name: "Jeera Rice", there: 50, left: riceLeft[i], paise: i === 0 ? 30800 : 0 },
  { id: "d-dal", name: "Dal Tadka", there: 40, left: dalLeft[i], paise: i === 0 ? 129200 : 0 },
  ...(i === 3 ? [{ id: "d-kheer", name: "Kheer", there: 8, left: 3, paise: 0 }] : []),
]));
const r3 = (n: number | null) => (n === null ? null : Math.round(n * 1000) / 1000);

test("a dish sums across the week", () => {
  const dal = wasteWeekOf(week, "2026-12-03", WASTE_PARAMS).ranked.find((d) => d.dishId === "d-dal");
  assert.deepEqual([dal?.there, dal?.countedLeft, r3(dal?.share ?? null)], [280, 34, 0.121]);
});

test("few plates are not ranked", () => {
  const w = wasteWeekOf(week, "2026-12-03", WASTE_PARAMS);
  assert.deepEqual(w.tooFew.map((d) => [d.dishId, d.there, d.countedLeft]), [["d-kheer", 8, 3]]);
  assert.equal(w.ranked.some((d) => d.dishId === "d-kheer"), false);
});

test("the costliest dish is first", () => {
  const w = wasteWeekOf(week, "2026-12-03", WASTE_PARAMS);
  assert.deepEqual(w.ranked.map((d) => [d.dishId, d.lostPaise]), [["d-dal", 129200], ["d-rice", 30800]]);
});

test("the kitchen share meets the goal", () => {
  const w = wasteWeekOf(week, "2026-12-03", WASTE_PARAMS);
  assert.deepEqual([w.there, w.countedLeft, r3(w.share), w.goalMet, w.ruleVersion, w.from, w.to], [638, 50, 0.078, true, "waste_ledger@1", "2026-11-27", "2026-12-03"]);
});

test("missing days are said", () => {
  const days = [...week.slice(3), dayOf("2026-11-26", [{ id: "d-dal", name: "Dal Tadka", there: 40, left: 40, paise: 0 }]),
    dayOf("2026-11-28", [{ id: "d-dal", name: "Dal Tadka", there: null, left: null, paise: 0 }])];
  const w = wasteWeekOf(days, "2026-12-03", WASTE_PARAMS);
  assert.equal(w.countedDays, 4);
  assert.equal(w.words, "counted on 4 of 7 days");
  assert.equal(w.there, 4 * 90 + 8);
});

test("no counted day has no share", () => {
  const w = wasteWeekOf([], "2026-12-03", WASTE_PARAMS);
  assert.deepEqual([w.share, w.goalMet, w.countedDays, w.words], [null, null, 0, "counted on 0 of 7 days"]);
});
