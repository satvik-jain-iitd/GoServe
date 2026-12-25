import { test } from "node:test";
import assert from "node:assert/strict";
import { VOICE_NUMBER_WORDS, voiceNumberOf } from "./voiceNumber";

test("Hindi number words", () => {
  assert.equal(voiceNumberOf("paanch"), 5);
  assert.equal(voiceNumberOf("panch"), 5);
  assert.equal(voiceNumberOf("bees"), 20);
  assert.equal(voiceNumberOf("das"), 10);
  assert.equal(voiceNumberOf("ek"), 1);
  assert.equal(voiceNumberOf("pachchis"), 25);
});

test("English words and digits", () => {
  assert.equal(voiceNumberOf("twelve"), 12);
  assert.equal(voiceNumberOf("12"), 12);
  assert.equal(voiceNumberOf(" Twelve "), 12);
});

test("big words", () => {
  assert.equal(voiceNumberOf("sau"), 100);
  assert.equal(voiceNumberOf("hundred"), 100);
});

test("not a number", () => {
  for (const w of ["tadka", "", "12.5", "-3", "toString", "constructor"]) assert.equal(voiceNumberOf(w), null, w);
  assert.ok(Object.isFrozen(VOICE_NUMBER_WORDS));
});
