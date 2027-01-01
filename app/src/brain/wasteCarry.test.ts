import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteCarry } from "./wasteCarry";
import { WASTE_PARAMS } from "./waste.params";
import type { WasteLine } from "./wasteLine";

const line = (o: Partial<WasteLine> = {}): WasteLine => ({
  kitchenId: "k1", day: "2026-12-02", slot: "day", dishId: "d-makhani", dishName: "Dal Makhani", cooked: 30, left: 4, went: "kept", ...o,
});

test("kept food from yesterday carries in", () => {
  assert.equal(wasteCarry([line()], "d-makhani", "2026-12-03", WASTE_PARAMS), 4);
});

test("thrown food does not carry", () => {
  assert.equal(wasteCarry([line({ went: "thrown" })], "d-makhani", "2026-12-03", WASTE_PARAMS), 0);
});

test("kept food carries one day only", () => {
  assert.equal(wasteCarry([line({ day: "2026-12-01" })], "d-makhani", "2026-12-03", WASTE_PARAMS), 0);
});

test("no earlier line is 0", () => {
  assert.equal(wasteCarry([], "d-makhani", "2026-12-03", WASTE_PARAMS), 0);
  assert.equal(wasteCarry([line({ dishId: "d-dal" })], "d-makhani", "2026-12-03", WASTE_PARAMS), 0);
});

test("the last count of yesterday is used", () => {
  const lines = [line({ savedAt: "2026-12-02T22:10:00+05:30" }), line({ went: "thrown", savedAt: "2026-12-02T22:25:00+05:30" })];
  assert.equal(wasteCarry(lines, "d-makhani", "2026-12-03", WASTE_PARAMS), 0);
});

test("with two carry days, the nearest day with a line wins", () => {
  const p = { ...WASTE_PARAMS, keptCarryDays: 2 };
  assert.equal(wasteCarry([line({ day: "2026-12-01" })], "d-makhani", "2026-12-03", p), 4);
  assert.equal(wasteCarry([line({ day: "2026-12-01" }), line({ went: "thrown" })], "d-makhani", "2026-12-03", p), 0);
});
