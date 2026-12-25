import { test } from "node:test";
import assert from "node:assert/strict";
import { adviserCardCheck } from "./adviserCard";
import { VOICE_SPEECH_CARD } from "./voiceCard";

test("the five numbers", () => {
  assert.equal(VOICE_SPEECH_CARD.expected_output_format, "{ text: string, lang: 'hi-IN' | 'en-IN', confidence?: number }");
  assert.equal(VOICE_SPEECH_CARD.max_latency_ms, 2000);
  assert.equal(VOICE_SPEECH_CARD.min_quality_score, 0.9);
  assert.equal(VOICE_SPEECH_CARD.cost_cap_per_call, 0.1);
  assert.equal(VOICE_SPEECH_CARD.costUnit, "INR per clip");
  assert.ok(VOICE_SPEECH_CARD.deterministic_fallback.includes("tap"));
  assert.ok(Object.isFrozen(VOICE_SPEECH_CARD));
});

test("the card passes F4's check", () => {
  assert.deepEqual(adviserCardCheck(VOICE_SPEECH_CARD), { ok: true });
});

test("no time limit is refused", () => {
  const { max_latency_ms: _drop, ...rest } = VOICE_SPEECH_CARD;
  assert.deepEqual(adviserCardCheck(rest), { ok: false, why: "missing: max_latency_ms" });
});

test("the version", () => {
  assert.equal(VOICE_SPEECH_CARD.version, "voice_speech_card@1");
  assert.match(VOICE_SPEECH_CARD.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
});
