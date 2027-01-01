// F2-S22: the list of refused words is a versioned setting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DIARY_GUARD_PARAMS } from "./diaryGuard.params";
import { PARAMS_VERSION } from "./params";

test("the shipped list carries a version in the agreed form", () => {
  assert.match(DIARY_GUARD_PARAMS.version, PARAMS_VERSION);
  assert.equal(DIARY_GUARD_PARAMS.version, "diary_guard@2");
});

test("version 2 still refuses the eight personal words", () => {
  assert.deepEqual([...DIARY_GUARD_PARAMS.refusedWords], ["name", "phone", "email", "address", "house", "landmark", "lat", "lng"]);
});

test("the shipped list is frozen", () => {
  assert.equal(Object.isFrozen(DIARY_GUARD_PARAMS), true);
  assert.equal(Object.isFrozen(DIARY_GUARD_PARAMS.refusedWords), true);
  assert.throws(() => (DIARY_GUARD_PARAMS.refusedWords as string[]).push("x"));
  assert.equal(DIARY_GUARD_PARAMS.refusedWords.length, 8);
});

test("version 2 lets only the exact key dishName pass (W3c)", () => {
  assert.deepEqual([...(DIARY_GUARD_PARAMS.allowedKeys ?? [])], ["dishName"]);
  assert.equal(Object.isFrozen(DIARY_GUARD_PARAMS.allowedKeys), true);
});
