// 12-S04: what the handover does with the photo step: no step, ask with a Skip, or must.
import { test } from "node:test";
import assert from "node:assert/strict";
import { packHandover, type PackHandoverSeen } from "./packHandover";
import { PACK_PHOTO_PARAMS } from "./packPhoto.params";

const seen = (o: Partial<PackHandoverSeen> = {}): PackHandoverSeen => ({ now: "2026-12-11T12:36:00+05:30", orderId: "o-1", kitchenId: "k-1", mode: "ask", check: null, skipped: false, ...o });
const P = PACK_PHOTO_PARAMS;

test("off never asks", () => {
  assert.deepEqual(packHandover(seen({ mode: "off" }), P).chose, { mode: "off", answer: "go", showStep: false, skipped: false });
});

test("ask with no photo offers a skip", () => {
  assert.deepEqual(packHandover(seen(), P).chose, { mode: "ask", answer: "ask_with_skip", showStep: true, skipped: false });
});

test("a skip in ask mode lets the bag go", () => {
  const c = packHandover(seen({ skipped: true }), P).chose;
  assert.equal(c.answer, "go");
  assert.equal(c.skipped, true);
});

test("must needs a fresh photo", () => {
  assert.equal(packHandover(seen({ mode: "must", check: "stale" }), P).chose.answer, "need_photo");
  const skip = packHandover(seen({ mode: "must", skipped: true }), P).chose;
  assert.equal(skip.answer, "need_photo");
  assert.equal(skip.skipped, false);
  assert.equal(packHandover(seen({ mode: "must", check: "ok" }), P).chose.answer, "go");
});

test("no setting means off (owner, 11 Dec 2026: the photo is optional, no step by default)", () => {
  for (const mode of [null, "auto" as never]) {
    const r = packHandover(seen({ mode }), P);
    assert.equal(r.chose.mode, "off");
    assert.equal(r.chose.showStep, false);
    assert.equal(r.ruleVersion, "pack_photo@2");
  }
});
