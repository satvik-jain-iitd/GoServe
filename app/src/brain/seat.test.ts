import { test } from "node:test";
import assert from "node:assert/strict";
import { seatKeyOf, seatOf, seatRowOf, type SeatRow } from "./seat";

const row = (key: string, version: number, value: unknown): SeatRow => ({ key, version, value, created_at: "2026-12-01T10:00:00Z" });
const shadow = { mode: "shadow", adviser: "fake@1", dailyCap: 100, by: "owner", at: "2026-12-01T10:00:00Z" };
const rows = [row("seat:rider_choice:k1", 2, shadow)];

test("a seat on shadow is read for its own kitchen", () => {
  assert.equal(seatKeyOf("rider_choice", "k1"), "seat:rider_choice:k1");
  const s = seatOf(rows, "rider_choice", "k1");
  assert.deepEqual(s, { kind: "rider_choice", kitchenId: "k1", mode: "shadow", adviser: "fake@1", dailyCap: 100, by: "owner", at: "2026-12-01T10:00:00Z" });
});

test("another kitchen or another kind is off", () => {
  assert.equal(seatOf(rows, "rider_choice", "k2").mode, "off");
  assert.equal(seatOf(rows, "promise", "k1").mode, "off");
});

test("unreadable seats are off (web: Unreadable means rules)", () => {
  assert.deepEqual(seatOf(null, "rider_choice", "k1"), { kind: "rider_choice", kitchenId: "k1", mode: "off", adviser: null, dailyCap: 0, by: "system", at: "" });
});

test("an unknown mode word is off", () => {
  assert.equal(seatOf([row("seat:rider_choice:k1", 1, { ...shadow, mode: "auto" })], "rider_choice", "k1").mode, "off");
  assert.equal(seatOf([row("seat:rider_choice:k1", 1, "shadow")], "rider_choice", "k1").mode, "off");
});

test("the newest version wins", () => {
  const two = [row("seat:rider_choice:k1", 3, { ...shadow, mode: "off" }), row("seat:rider_choice:k1", 2, shadow)];
  assert.equal(seatOf(two, "rider_choice", "k1").mode, "off");
  assert.equal(seatRowOf(two, "rider_choice", "k1")?.version, 3);
  assert.equal(seatRowOf([...two].reverse(), "rider_choice", "k1")?.version, 3);
});
