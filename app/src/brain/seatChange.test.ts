import { test } from "node:test";
import assert from "node:assert/strict";
import { seatChange, type SeatChange, type SeatChecks } from "./seatChange";
import type { SeatRow } from "./seat";

const at = "2026-12-12T10:00:00+05:30";
const v3: SeatRow = { key: "seat:ready_time:k1", version: 3, value: { kind: "ready_time", kitchenId: "k1", mode: "off", adviser: null, dailyCap: 0, by: "system", at: "" }, created_at: "2026-12-01T10:00:00+05:30" };
const toShadow: SeatChange = { kind: "ready_time", kitchenId: "k1", mode: "shadow", adviser: "fake-nearest@1", dailyCap: 500, by: "admin-1", at };
const toDecide: SeatChange = { ...toShadow, mode: "decide", at: "2026-12-26T09:05:00+05:30" };
const yes = { by: "owner", at: "2026-12-26T09:00:00+05:30", note: "Yes for ready time at k1" };
const good: SeatChecks = { card: { ok: true }, golden: { pass: true }, gate: { pass: true, why: [] }, yes };

test("a move to shadow makes a new version", () => {
  const rows = [v3];
  const before = structuredClone(rows);
  const r = seatChange(rows, toShadow, { card: { ok: true }, golden: null, gate: null, yes: null });
  assert.deepEqual(r, { ok: true, row: { key: "seat:ready_time:k1", version: 4, value: { kind: "ready_time", kitchenId: "k1", mode: "shadow", adviser: "fake-nearest@1", dailyCap: 500, by: "admin-1", at }, created_at: at } });
  assert.deepEqual(rows, before);
  const first = seatChange([], toShadow, good);
  assert.equal(first.ok && first.row.version, 1);
});

test("decide without a passed gate is refused", () => {
  assert.deepEqual(seatChange([v3], toDecide, { ...good, gate: { pass: false, why: ["x"] } }), { ok: false, why: "gate_not_passed" });
  assert.deepEqual(seatChange([v3], toDecide, { ...good, gate: null }), { ok: false, why: "gate_not_passed" });
});

test("decide with a passed gate and golden set but no yes is refused", () => {
  assert.deepEqual(seatChange([v3], toDecide, { ...good, yes: null }), { ok: false, why: "needs_owner_yes" });
  assert.deepEqual(seatChange([v3], toDecide, { ...good, yes: { ...yes, note: "  " } }), { ok: false, why: "needs_owner_yes" });
});

test("decide with the yes is kept with the yes", () => {
  const v4: SeatRow = { ...v3, version: 4, value: { ...(v3.value as object), mode: "shadow" } };
  const r = seatChange([v3, v4], toDecide, good);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.row.version, 5);
  assert.deepEqual(r.row.value, { kind: "ready_time", kitchenId: "k1", mode: "decide", adviser: "fake-nearest@1", dailyCap: 500, by: "admin-1", at: "2026-12-26T09:05:00+05:30", yes });
});

test("no kitchen is refused", () => {
  assert.deepEqual(seatChange([v3], { ...toShadow, kitchenId: "" }, good), { ok: false, why: "one_kitchen_at_a_time" });
  assert.deepEqual(seatChange([v3], toShadow, { ...good, card: { ok: false } }), { ok: false, why: "card_not_accepted" });
  assert.deepEqual(seatChange([v3], toDecide, { ...good, golden: null }), { ok: false, why: "golden_not_passed" });
  assert.deepEqual(seatChange([v3], toDecide, { ...good, golden: { pass: false } }), { ok: false, why: "golden_not_passed" });
});
