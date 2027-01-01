import { test } from "node:test";
import assert from "node:assert/strict";
import { seatOff } from "./seatOff";
import type { SeatRow } from "./seat";

const at = "2026-12-27T13:05:00+05:30";
const yes = { by: "owner", at: "2026-12-26T09:00:00+05:30", note: "Yes for ready time at k1" };
const v5: SeatRow = { key: "seat:ready_time:k1", version: 5, value: { kind: "ready_time", kitchenId: "k1", mode: "decide", adviser: "fake-nearest@1", dailyCap: 500, by: "admin-1", at: "2026-12-26T09:05:00+05:30", yes }, created_at: "2026-12-26T09:05:00+05:30" };

test("off makes a new version on the rule", () => {
  assert.deepEqual(seatOff([v5], "ready_time", "k1", "admin-1", at), {
    changed: true,
    row: { key: "seat:ready_time:k1", version: 6, value: { kind: "ready_time", kitchenId: "k1", mode: "off", adviser: null, dailyCap: 500, by: "admin-1", at }, created_at: at },
  });
});

test("off needs no check", () => {
  assert.equal(seatOff.length, 5); // rows, kind, kitchenId, by, at: no gate, golden set or card
  assert.equal(seatOff([{ ...v5, value: { ...(v5.value as object), mode: "shadow" } }], "ready_time", "k1", "admin-1", at).changed, true);
});

test("an off seat stays as it is", () => {
  const v4: SeatRow = { ...v5, version: 4, value: { ...(v5.value as object), mode: "off" } };
  assert.deepEqual(seatOff([v4], "ready_time", "k1", "admin-1", at), { changed: false, row: v4 });
  assert.deepEqual(seatOff([], "ready_time", "k1", "admin-1", at), { changed: false, row: null });
  assert.deepEqual(seatOff([v5], "ready_time", "k2", "admin-1", at), { changed: false, row: null });
});

test("the rows that came in are not changed", () => {
  const rows = [v5];
  const before = structuredClone(rows);
  seatOff(rows, "ready_time", "k1", "admin-1", at);
  assert.deepEqual(rows, before);
});
