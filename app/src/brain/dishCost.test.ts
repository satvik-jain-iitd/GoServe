import { test } from "node:test";
import assert from "node:assert/strict";
import { dishCostOn, type DishCost } from "./dishCost";

const c = (costPaise: number, fromDay: string, savedAt = "2026-12-01T10:00:00+05:30"): DishCost => ({ dishId: "d-dal", costPaise, fromDay, savedAt });
const two = [c(3800, "2026-12-01"), c(4200, "2026-12-05")];

test("a day uses the cost that started on or before it", () => {
  assert.equal(dishCostOn(two, "d-dal", "2026-12-03"), 3800);
});

test("the start day itself uses the new cost", () => {
  assert.equal(dishCostOn(two, "d-dal", "2026-12-05"), 4200);
  assert.equal(dishCostOn([...two].reverse(), "d-dal", "2026-12-09"), 4200);
});

test("a day before any cost is null, never 0", () => {
  assert.equal(dishCostOn(two, "d-dal", "2026-11-30"), null);
  assert.equal(dishCostOn(two, "d-rice", "2026-12-03"), null);
  assert.equal(dishCostOn([], "d-dal", "2026-12-03"), null);
});

test("on one start day the cost typed last wins", () => {
  const a = c(3800, "2026-12-01", "2026-12-01T10:00:00+05:30"), b = c(4000, "2026-12-01", "2026-12-01T10:05:00+05:30");
  assert.equal(dishCostOn([a, b], "d-dal", "2026-12-03"), 4000);
  assert.equal(dishCostOn([b, a], "d-dal", "2026-12-03"), 4000);
});
