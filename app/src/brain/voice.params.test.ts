import { test } from "node:test";
import assert from "node:assert/strict";
import { VOICE_PARAMS, checkVoiceParams } from "./voice.params";
import { PARAMS_VERSION } from "./params";

test("the first numbers are version 1", () => {
  assert.equal(VOICE_PARAMS.repeatGapSec, 60);
  assert.equal(VOICE_PARAMS.maxAgeSec, 300);
  assert.equal(VOICE_PARAMS.confirmWaitSec, 30);
  assert.equal(VOICE_PARAMS.maxCount, 500);
  assert.equal(VOICE_PARAMS.language, "hi-IN");
  assert.equal(VOICE_PARAMS.version, "voice_helper@1");
});

test("the limits of lines, dishes and the gate", () => {
  const { maxLineChars, dishesSpoken, batchAheadMin, minWordSim, minDishScore, minRightShare, maxWrongCounts } = VOICE_PARAMS;
  assert.deepEqual({ maxLineChars, dishesSpoken, batchAheadMin, minWordSim, minDishScore, minRightShare, maxWrongCounts }, { maxLineChars: 120, dishesSpoken: 3, batchAheadMin: 30, minWordSim: 0.75, minDishScore: 0.5, minRightShare: 0.9, maxWrongCounts: 0 });
});

test("the words", () => {
  assert.ok(VOICE_PARAMS.words.repeat.includes("phir se"));
  assert.ok(VOICE_PARAMS.words.next_batch.includes("agla batch"));
  assert.ok(VOICE_PARAMS.words.left_to_cook.includes("kitna baaki"));
  assert.ok(VOICE_PARAMS.words.count.includes("bacha"));
  assert.equal(VOICE_PARAMS.tapText, "Samajh nahi aaya, tap karo");
});

test("the object, its words and each word list are frozen", () => {
  assert.ok(Object.isFrozen(VOICE_PARAMS));
  assert.ok(Object.isFrozen(VOICE_PARAMS.words));
  for (const list of Object.values(VOICE_PARAMS.words)) assert.ok(Object.isFrozen(list));
});

test("word lists are lower case with one space between words", () => {
  for (const list of Object.values(VOICE_PARAMS.words)) for (const w of list) assert.match(w, /^[a-z]+( [a-z]+)*$/);
});

test("the version has the agreed form", () => {
  assert.match(VOICE_PARAMS.version, PARAMS_VERSION);
});

test("a minus gap is refused, and so are other bad numbers", () => {
  assert.equal(checkVoiceParams({ ...VOICE_PARAMS, repeatGapSec: -1 }), "repeatGapSec must be 0 or more");
  assert.equal(checkVoiceParams(VOICE_PARAMS), null);
  assert.equal(checkVoiceParams({ ...VOICE_PARAMS, minRightShare: 1.2 }), "minRightShare must be 0 to 1");
  assert.equal(checkVoiceParams({ ...VOICE_PARAMS, version: "voice-v1" }), "version must look like voice_helper@1");
  assert.equal(checkVoiceParams({ ...VOICE_PARAMS, maxWrongCounts: 1.5 }), "maxWrongCounts must be 0 or more");
});
