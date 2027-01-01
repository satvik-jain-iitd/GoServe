// 9-S02: looked, asked, and looked but did not ask, per pin.
import { test } from "node:test";
import assert from "node:assert/strict";
import { nextKitchenPinDays, type NextKitchenEvent } from "./nextKitchenPinDays";

const ev = (o: Partial<NextKitchenEvent> = {}): NextKitchenEvent => ({ pin: "800013", who: "a", at: "2026-12-11T05:00:00.000Z", asked: false, ...o });

test("one person, one count, an ask beats a look", () => {
  assert.deepEqual(nextKitchenPinDays([ev(), ev({ who: "b" }), ev({ who: "c" }), ev({ asked: true })]), [
    { pin: "800013", day: "2026-12-11", lookedNotAsked: 2, askers: 1 },
  ]);
});

test("five looks of one person are one", () => {
  const b = ["2026-12-11T05:00:00.000Z", "2026-12-11T06:00:00.000Z", "2026-12-12T04:00:00.000Z", "2026-12-11T07:00:00.000Z", "2026-12-10T05:00:00.000Z"];
  assert.deepEqual(nextKitchenPinDays(b.map((at) => ev({ who: "b", at }))), [{ pin: "800013", day: "2026-12-12", lookedNotAsked: 1, askers: 0 }]);
});

test("an ask alone is also a look", () => {
  assert.deepEqual(nextKitchenPinDays([ev({ pin: "800020", who: "d", asked: true })]), [{ pin: "800020", day: "2026-12-11", lookedNotAsked: 0, askers: 1 }]);
});

test("a line with no pin is left out", () => {
  assert.deepEqual(nextKitchenPinDays([ev({ pin: null }), ev({ pin: "80001", who: "x" }), ev({ who: "y" })]), [
    { pin: "800013", day: "2026-12-11", lookedNotAsked: 1, askers: 0 },
  ]);
});

test("no who in the answer, and rows sort by pin then day", () => {
  const rows = nextKitchenPinDays([ev({ pin: "800020" }), ev({ who: "b", at: "2026-12-10T05:00:00.000Z" }), ev({ who: "c" })]);
  assert.deepEqual(rows.map((r) => `${r.pin} ${r.day}`), ["800013 2026-12-10", "800013 2026-12-11", "800020 2026-12-11"]);
  for (const r of rows) assert.deepEqual(Object.keys(r).sort(), ["askers", "day", "lookedNotAsked", "pin"]);
});
