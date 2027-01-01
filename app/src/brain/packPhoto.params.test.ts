// 12-S16: the numbers of the photo step and the seal check, in one versioned file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PACK_PHOTO_PARAMS, PACK_SEAL_PARAMS } from "./packPhoto.params";

test("the photo numbers", () => {
  assert.deepEqual({ ...PACK_PHOTO_PARAMS }, { version: "pack_photo@2", freshMinutes: 10, minWidth: 640, maxBytes: 3000000, defaultMode: "off", minBags: 1, maxBags: 10 });
});

test("the seal numbers", () => {
  assert.deepEqual({ ...PACK_SEAL_PARAMS }, { version: "pack_seal@1", maxMs: 4000, minConfidence: 0.6, costCapUsd: 0.0006, floor: 0.9 });
});

test("versions in the agreed form and frozen", () => {
  for (const p of [PACK_PHOTO_PARAMS, PACK_SEAL_PARAMS]) {
    assert.match(p.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
    assert.equal(Object.isFrozen(p), true);
  }
});
