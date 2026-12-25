import { test } from "node:test";
import assert from "node:assert/strict";
import { VOICE_GOLDEN, VOICE_GOLDEN_MENU } from "./golden/voiceCommand.golden";

test("60 cases, 10 a group", () => {
  assert.equal(VOICE_GOLDEN.length, 60);
  for (const g of ["repeat", "next_batch", "left_to_cook", "count", "unknown", "noisy"]) {
    assert.equal(VOICE_GOLDEN.filter((c) => c.group === g).length, 10, g);
  }
});

test("a count names the dish and the number", () => {
  const ids = new Set(VOICE_GOLDEN_MENU.map((d) => d.dishId));
  const counts = VOICE_GOLDEN.flatMap((c) => (c.want.cmd === "count" ? [c.want] : []));
  assert.ok(counts.length >= 10);
  for (const w of counts) {
    assert.ok(ids.has(w.dishId), w.dishId);
    assert.ok(Number.isInteger(w.left));
  }
});

test("no personal text", () => {
  for (const c of VOICE_GOLDEN) {
    assert.doesNotMatch(c.text, /\d{6,}/);
    assert.doesNotMatch(c.text, /@/);
    assert.doesNotMatch(c.text, /\b(road|rd|street|nagar|sector|lane|gali)\b/i);
  }
});

test("all made up, ids unique, dishes on the golden menu", () => {
  const ids = new Set(VOICE_GOLDEN_MENU.map((d) => d.dishId));
  assert.ok(VOICE_GOLDEN.every((c) => c.madeUp === true));
  assert.equal(new Set(VOICE_GOLDEN.map((c) => c.id)).size, 60);
  for (const c of VOICE_GOLDEN) if ("dishId" in c.want) assert.ok(ids.has(c.want.dishId), c.id);
});
