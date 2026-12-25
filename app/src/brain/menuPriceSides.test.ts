// 11-S27: the before and after sides of one price change: plates, open minutes, open days.
import { test } from "node:test";
import assert from "node:assert/strict";
import { menuPriceSidesOf } from "./menuPriceSides";
import type { MenuSaleLine } from "./menuWindow";

const q = { dishId: "veg-thali", changeAt: "2026-12-01T10:00:00+05:30", from: "2026-11-20T00:00:00+05:30", to: "2026-12-10T00:00:00+05:30" };
const line = (placedAt: string, plates: number, dishId = "veg-thali"): MenuSaleLine => ({ kitchenId: "k1", placedAt, dishId, plates, pricePaise: 12000 });

test("plates split at the change", () => {
  const r = menuPriceSidesOf(q, [line("2026-11-25T13:00:00+05:30", 3), line("2026-12-05T13:00:00+05:30", 2)], [], []);
  assert.equal(r.before.plates, 3);
  assert.equal(r.after.plates, 2);
});

test("other dishes are left out", () => {
  const r = menuPriceSidesOf(q, [line("2026-11-25T13:00:00+05:30", 3), line("2026-12-05T13:00:00+05:30", 4, "paneer-roll")], [], []);
  assert.deepEqual([r.before.plates, r.after.plates], [3, 0]);
});

test("a line outside the window is left out", () => {
  const r = menuPriceSidesOf(q, [line("2026-11-19T13:00:00+05:30", 3), line("2026-12-10T00:00:00+05:30", 2)], [], []);
  assert.deepEqual([r.before.plates, r.after.plates], [0, 0]);
});

test("a slot across the change is cut in two", () => {
  const r = menuPriceSidesOf(q, [], [{ from: "2026-12-01T09:00:00+05:30", to: "2026-12-01T11:00:00+05:30" }], []);
  assert.deepEqual(r.before, { plates: 0, minutes: 60, days: 1 });
  assert.deepEqual(r.after, { plates: 0, minutes: 60, days: 1 });
});

test("sold-out time is taken off", () => {
  const r = menuPriceSidesOf(q, [], [{ from: "2026-12-05T11:00:00+05:30", to: "2026-12-05T22:00:00+05:30" }], [{ from: "2026-12-05T13:00:00+05:30", to: "2026-12-05T14:00:00+05:30" }]);
  assert.equal(r.after.minutes, 600);
  assert.equal(r.before.minutes, 0);
});
