// 12-S03: is this photo fresh and for this order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { packFresh } from "./packFresh";

const t = (hm: string) => `2026-12-11T${hm}:00+05:30`;
const ph = (o = {}) => ({ orderId: "o-1", takenAt: t("12:30"), widthPx: 1080, bytes: 420000, ...o });
const handover = { orderId: "o-1", at: t("12:36") };

test("a photo 6 minutes before is ok", () => {
  assert.equal(packFresh(ph(), handover), "ok");
  assert.equal(packFresh(ph({ takenAt: t("12:26") }), handover), "ok");
});

test("a photo 16 minutes before is stale", () => {
  assert.equal(packFresh(ph({ takenAt: t("12:20") }), handover), "stale");
});

test("another order is wrong_order", () => {
  assert.equal(packFresh(ph({ orderId: "o-2" }), handover), "wrong_order");
});

test("size checks", () => {
  assert.equal(packFresh(ph({ widthPx: 480 }), handover), "too_small");
  assert.equal(packFresh(ph({ bytes: 3_500_000 }), handover), "too_big");
  assert.equal(packFresh(ph({ widthPx: 640, bytes: 3_000_000 }), handover), "ok");
});

test("a photo after the handover is stale", () => {
  assert.equal(packFresh(ph({ takenAt: t("12:40") }), handover), "stale");
});
