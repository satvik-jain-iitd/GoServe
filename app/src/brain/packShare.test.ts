// 12-S05: the share of handed-over orders with a fresh photo, for one kitchen and one India day.
import { test } from "node:test";
import assert from "node:assert/strict";
import { packShareOf } from "./packShare";
import { PACK_PHOTO_RECORD_VERSION, type PackPhoto } from "./packPhoto";

const q = { kitchenId: "k-1", day: "2026-12-11" };
const ho = (orderId: string, at = "2026-12-11T12:36:00+05:30", kitchenId = "k-1") => ({ orderId, kitchenId, at });
const rec = (orderId: string, takenAt = "2026-12-11T12:30:00+05:30", skipped = false): PackPhoto => ({
  orderId, kitchenId: "k-1", takenAt, role: "kitchen", path: skipped ? null : `pack/k-1/2026-12-11/${orderId}-1.jpg`,
  bagCount: skipped ? null : 1, widthPx: skipped ? null : 1080, bytes: skipped ? null : 420000, skipped, version: PACK_PHOTO_RECORD_VERSION,
});

test("the share of a day", () => {
  const ids = Array.from({ length: 10 }, (_, i) => `o-${i}`);
  const records = [...ids.slice(0, 7).map((id) => rec(id)), ...ids.slice(7).map((id) => rec(id, "2026-12-11T12:36:00+05:30", true))];
  assert.deepEqual(packShareOf(ids.map((id) => ho(id)), records, q), { handed: 10, withPhoto: 7, skipped: 3, none: 0, share: 0.7 });
});

test("a stale photo is not a photo", () => {
  assert.deepEqual(packShareOf([ho("o-1")], [rec("o-1", "2026-12-11T12:16:00+05:30")], q), { handed: 1, withPhoto: 0, skipped: 0, none: 1, share: 0 });
  const r = packShareOf([ho("o-1")], [rec("o-1", "2026-12-11T12:16:00+05:30"), rec("o-1", "2026-12-11T12:36:00+05:30", true)], q);
  assert.equal(r.skipped, 1);
});

test("one order counts once", () => {
  const r = packShareOf([ho("o-1"), ho("o-1")], [rec("o-1"), rec("o-1", "2026-12-11T12:31:00+05:30")], q);
  assert.deepEqual(r, { handed: 1, withPhoto: 1, skipped: 0, none: 0, share: 1 });
});

test("no handover means no share, not 0", () => {
  assert.deepEqual(packShareOf([], [], q), { handed: 0, withPhoto: 0, skipped: 0, none: 0, share: null });
});

test("the India day decides", () => {
  const r = packShareOf([ho("o-1", "2026-12-11T19:00:00Z"), ho("o-2", "2026-12-11T12:00:00+05:30", "k-2")], [], q);
  assert.equal(r.handed, 0);
});
