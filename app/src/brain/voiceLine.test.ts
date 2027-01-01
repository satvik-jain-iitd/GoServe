import { test } from "node:test";
import assert from "node:assert/strict";
import { VOICE_LINE_KINDS, voiceLineProblem, type VoiceLine } from "./voiceLine";
import { VOICE_PARAMS } from "./voice.params";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const line = (o: Partial<VoiceLine> = {}): VoiceLine => ({ kind: "cancelled", key: "cancelled:o1", text: "Order 1043 cancel. Cooking band karo.", madeAt: at("12:05"), orderId: "o1", ...o });

test("a short cancel line is good", () => {
  assert.equal(voiceLineProblem(line(), VOICE_PARAMS), null);
});

test("empty text is refused", () => {
  assert.equal(voiceLineProblem(line({ text: "" }), VOICE_PARAMS), "text is empty");
  assert.equal(voiceLineProblem(line({ text: "   " }), VOICE_PARAMS), "text is empty");
});

test("a long line is refused", () => {
  assert.equal(voiceLineProblem(line({ text: "a".repeat(121) }), VOICE_PARAMS), "text is over 120 characters");
  assert.equal(voiceLineProblem(line({ text: "a".repeat(120) }), VOICE_PARAMS), null);
  assert.equal(voiceLineProblem(line({ text: "a".repeat(41) }), { ...VOICE_PARAMS, maxLineChars: 40 }), "text is over 40 characters");
});

test("an unknown kind is refused", () => {
  assert.equal(voiceLineProblem(line({ kind: "weather" as never }), VOICE_PARAMS), "kind must be new_order, cancelled, start_batch or answer");
});

test("the kinds are in urgency order", () => {
  assert.deepEqual(VOICE_LINE_KINDS, ["answer", "cancelled", "new_order", "start_batch"]);
});
