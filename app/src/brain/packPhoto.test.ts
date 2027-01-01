// 12-S01: the shape of one photo record. Ids and numbers only, never a person.
import { test } from "node:test";
import assert from "node:assert/strict";
import { packPhoto, packSkip } from "./packPhoto";

const inp = (o = {}) => ({ orderId: "o-1", kitchenId: "k-1", takenAt: "2026-12-11T12:30:00Z", role: "kitchen", path: "pack/k-1/2026-12-11/o-1-1.jpg", bagCount: 2, widthPx: 1080, bytes: 420000, ...o });

test("a record keeps what it was given", () => {
  assert.deepEqual(packPhoto(inp()), { ...inp(), role: "kitchen", skipped: false, version: "pack_photo_record@1" });
});

test("a customer may not take the photo", () => {
  assert.deepEqual(packPhoto(inp({ role: "customer" })), { refused: "bad_role" });
  assert.equal((packPhoto(inp({ role: "rider" })) as { role: string }).role, "rider");
});

test("bag count is 1 to 10", () => {
  for (const bagCount of [0, 11, 2.5]) assert.deepEqual(packPhoto(inp({ bagCount })), { refused: "bad_bag_count" });
  for (const bagCount of [1, 10]) assert.equal((packPhoto(inp({ bagCount })) as { bagCount: number }).bagCount, bagCount);
});

test("no personal key is in a record", () => {
  const r = packPhoto({ ...inp(), name: "A", phone: "9", address: "x", lat: 1, lng: 2 } as ReturnType<typeof inp>);
  assert.deepEqual(Object.keys(r).sort(), ["bagCount", "bytes", "kitchenId", "orderId", "path", "role", "skipped", "takenAt", "version", "widthPx"]);
});

test("an empty order id is refused", () => {
  assert.deepEqual(packPhoto(inp({ orderId: "" })), { refused: "bad_id" });
  assert.deepEqual(packPhoto(inp({ kitchenId: "" })), { refused: "bad_id" });
});

// 12-S18: the record of a Skip.
test("a skip is a record with no photo", () => {
  assert.deepEqual(packSkip({ orderId: "o-1", kitchenId: "k-1", at: "2026-12-11T12:36:00Z", role: "kitchen" }), {
    orderId: "o-1", kitchenId: "k-1", takenAt: "2026-12-11T12:36:00Z", role: "kitchen", path: null, bagCount: null, widthPx: null, bytes: null, skipped: true, version: "pack_photo_record@1",
  });
});

test("a customer may not skip", () => {
  assert.deepEqual(packSkip({ orderId: "o-1", kitchenId: "k-1", at: "2026-12-11T12:36:00Z", role: "customer" }), { refused: "bad_role" });
  assert.deepEqual(packSkip({ orderId: "", kitchenId: "k-1", at: "2026-12-11T12:36:00Z", role: "rider" }), { refused: "bad_id" });
});
