import { test } from "node:test";
import assert from "node:assert/strict";
import { forecastOpenSlots } from "./forecastOpenSlots";

const at = (hm: string, day = "2026-12-11") => `${day}T${hm}:00+05:30`;
const D = "2026-12-11";

test("a three hour span gives three slots", () => {
  assert.deepEqual(forecastOpenSlots([{ from: at("12:00"), to: at("15:00") }], D), ["2026-12-11T12", "2026-12-11T13", "2026-12-11T14"]);
});

test("a span across an hour line opens both hours", () => {
  assert.deepEqual(forecastOpenSlots([{ from: at("12:40"), to: at("13:10") }], D), ["2026-12-11T12", "2026-12-11T13"]);
});

test("the end is not inside", () => {
  assert.ok(!forecastOpenSlots([{ from: at("14:30"), to: at("15:00") }], D).includes("2026-12-11T15"));
});

test("two spans in one hour give it once", () => {
  assert.deepEqual(forecastOpenSlots([{ from: at("13:00"), to: at("13:20") }, { from: at("13:40"), to: at("14:00") }], D), ["2026-12-11T13"]);
});

test("a span of another day adds nothing", () => {
  assert.deepEqual(forecastOpenSlots([{ from: at("12:00", "2026-12-10"), to: at("13:00", "2026-12-10") }], D), []);
});
