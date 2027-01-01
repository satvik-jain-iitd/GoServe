import { test } from "node:test";
import assert from "node:assert/strict";
import { forecastDishCounts, type ForecastDishLine } from "./forecastDishCounts";

const at = (hm: string, day = "2026-12-11") => `${day}T${hm}:00+05:30`;
const line = (dishId: string, qty: number, hm: string, kitchenId = "k1"): ForecastDishLine => ({ kitchenId, placedAt: at(hm), dishId, qty });
const c = (slot: string, dish: string, count: number) => ({ kitchenId: "k1", slot, of: `dish:${dish}`, count });
const T13 = "2026-12-11T13";

test("portions add up per dish", () => {
  const out = forecastDishCounts([line("veg-thali", 2, "13:05"), line("veg-thali", 1, "13:40"), line("paneer-roll", 1, "13:40")], "k1", [T13], ["paneer-roll", "veg-thali"]);
  assert.deepEqual(out, { counts: [c(T13, "paneer-roll", 1), c(T13, "veg-thali", 3)], badLines: [] });
});

test("a menu dish with no sale is 0", () => {
  assert.deepEqual(forecastDishCounts([], "k1", [T13], ["dal-rice"]).counts, [c(T13, "dal-rice", 0)]);
});

test("a bad quantity is skipped and listed", () => {
  const bad = [line("veg-thali", 0, "13:05"), line("veg-thali", -1, "13:10"), line("veg-thali", 1.5, "13:15")];
  assert.deepEqual(forecastDishCounts(bad, "k1", [T13], ["veg-thali"]), { counts: [c(T13, "veg-thali", 0)], badLines: bad });
});

test("a dish not on the menu list still counts when sold", () => {
  assert.deepEqual(forecastDishCounts([line("chai", 2, "13:05")], "k1", [T13], []).counts, [c(T13, "chai", 2)]);
});

test("a line outside the open slots adds nothing", () => {
  assert.deepEqual(forecastDishCounts([line("veg-thali", 2, "16:10")], "k1", [T13], ["veg-thali"]).counts, [c(T13, "veg-thali", 0)]);
});

test("another kitchen adds nothing; the list sorts by slot, then dish", () => {
  const out = forecastDishCounts([line("chai", 1, "14:05"), line("veg-thali", 4, "13:05", "k2")], "k1", [T13, "2026-12-11T14"], ["veg-thali"]);
  assert.deepEqual(out.counts, [c(T13, "veg-thali", 0), c("2026-12-11T14", "chai", 1), c("2026-12-11T14", "veg-thali", 0)]);
});
