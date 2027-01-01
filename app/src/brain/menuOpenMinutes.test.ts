// 11-S19: open minutes of a dish over the kitchen's open hours, less its sold-out time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { menuOpenMinutesOf } from "./menuOpenMinutes";

const at = (day: string, hm: string) => `2026-12-${day}T${hm}:00+05:30`;

test("sold-out time is taken off", () => {
  const r = menuOpenMinutesOf([{ from: at("01", "13:00"), to: at("01", "14:00") }], [{ from: at("01", "13:10"), to: at("01", "14:00") }]);
  assert.deepEqual(r, { minutes: 10, days: 1 });
});

test("a clean fortnight", () => {
  const slots = [];
  for (let d = 1; d <= 14; d++) for (let h = 12; h < 18; h++)
    slots.push({ from: at(String(d).padStart(2, "0"), `${h}:00`), to: at(String(d).padStart(2, "0"), `${h + 1}:00`) });
  assert.deepEqual(menuOpenMinutesOf(slots, []), { minutes: 5040, days: 14 });
});

test("a fully sold-out day is not a day", () => {
  const slots = [
    { from: at("01", "12:00"), to: at("01", "13:00") },
    { from: at("01", "13:00"), to: at("01", "14:00") },
    { from: at("02", "12:00"), to: at("02", "13:00") },
  ];
  const r = menuOpenMinutesOf(slots, [{ from: at("01", "11:00"), to: at("01", "15:00") }]);
  assert.deepEqual(r, { minutes: 60, days: 1 });
});
