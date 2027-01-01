// 11-S04: money kept per plate, the price paid less that day's cost.
import { test } from "node:test";
import assert from "node:assert/strict";
import { menuKeptOf } from "./menuKept";
import type { MenuSaleLine } from "./menuWindow";
import type { DishCost } from "./dishCost";

const line = (placedAt: string, plates = 1): MenuSaleLine => ({ kitchenId: "k1", placedAt, dishId: "veg-thali", plates, pricePaise: 13000 });
const cost = (fromDay: string): DishCost => ({ dishId: "veg-thali", costPaise: 7800, fromDay, savedAt: `${fromDay}T09:00:00+05:30` });

test("kept per plate is price minus that day's cost", () => {
  const r = menuKeptOf([line("2026-12-05T13:00:00+05:30")], [cost("2026-12-01")]);
  assert.equal(r.byDish["veg-thali"].keptPerPlate, 5200);
  assert.deepEqual(r.noCost, []);
});

test("no cost that day is null, never 0", () => {
  const r = menuKeptOf([line("2026-12-05T13:00:00+05:30")], [cost("2026-12-06")]);
  assert.equal(r.byDish["veg-thali"], undefined);
  assert.deepEqual(r.noCost, ["veg-thali"]);
});

test("the window total adds every plate", () => {
  const r = menuKeptOf([line("2026-12-05T13:00:00+05:30", 2), line("2026-12-06T13:00:00+05:30")], [cost("2026-12-01")]);
  assert.deepEqual(r.byDish["veg-thali"], { plates: 3, keptPaise: 15600, keptPerPlate: 5200 });
});

test("one line with no cost marks the whole dish", () => {
  const lines = [line("2026-12-05T13:00:00+05:30"), line("2026-12-04T13:00:00+05:30"), line("2026-12-03T13:00:00+05:30")];
  const r = menuKeptOf(lines, [cost("2026-12-05")]);
  assert.equal(r.byDish["veg-thali"], undefined);
  assert.deepEqual(r.noCost, ["veg-thali"]);
});
