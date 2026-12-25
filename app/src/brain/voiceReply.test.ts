import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceReplyOf, type VoiceReplyContext } from "./voiceReply";
import { voiceBatchLines } from "./voiceBatchLines";
import type { VoiceLine } from "./voiceLine";
import { VOICE_PARAMS } from "./voice.params";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const NOW = at("12:02");
const cancel: VoiceLine = { kind: "cancelled", key: "cancelled:o1", text: "Order 1043 cancel. Cooking band karo.", madeAt: at("12:00"), orderId: "o1" };
const batches = voiceBatchLines([
  { dishId: "d-roti", dishName: "Roti", portions: 40, startBy: at("12:10") },
  { dishId: "d-dal", dishName: "Dal Tadka", portions: 20, startBy: at("11:40") },
], at("11:40"), VOICE_PARAMS);
const ctx = (o: Partial<VoiceReplyContext> = {}): VoiceReplyContext => ({ lastSaid: cancel, batches, planned: {}, cooked: {}, ...o });

test("repeat says the last line again", () => {
  assert.deepEqual(voiceReplyOf({ cmd: "repeat" }, ctx(), NOW, VOICE_PARAMS), { kind: "answer", key: "answer:repeat:" + NOW, text: "Order 1043 cancel. Cooking band karo.", madeAt: NOW });
  assert.equal(voiceReplyOf({ cmd: "repeat" }, ctx({ lastSaid: null }), NOW, VOICE_PARAMS), null);
});

test("next batch says the first batch line", () => {
  assert.equal(batches.length, 2);
  const r = voiceReplyOf({ cmd: "next_batch" }, ctx(), NOW, VOICE_PARAMS);
  assert.equal(r?.text, "11:40 tak Dal Tadka ke 20 plate shuru karo");
  assert.equal(r?.key, "answer:next_batch:" + NOW);
  assert.equal(r?.kind, "answer");
  assert.equal(voiceReplyOf({ cmd: "next_batch" }, ctx({ batches: [] }), NOW, VOICE_PARAMS)?.text, "Abhi koi batch nahi");
});

test("left to cook uses the plan and the count", () => {
  const c = { cmd: "left_to_cook" as const, dishId: "d-dal", dishName: "Dal Tadka" };
  assert.equal(voiceReplyOf(c, ctx({ planned: { "d-dal": 20 }, cooked: { "d-dal": 12 } }), NOW, VOICE_PARAMS)?.text, "Dal Tadka: 8 plate baaki");
  assert.equal(voiceReplyOf(c, ctx({ planned: { "d-dal": 20 } }), NOW, VOICE_PARAMS)?.text, "Dal Tadka: 20 plate baaki");
  assert.equal(voiceReplyOf(c, ctx(), NOW, VOICE_PARAMS)?.text, "Dal Tadka ka plan nahi hai");
});

test("unknown says tap, a count says nothing here", () => {
  assert.deepEqual(voiceReplyOf({ cmd: "unknown" }, ctx(), NOW, VOICE_PARAMS), { kind: "answer", key: "answer:tap", text: "Samajh nahi aaya, tap karo", madeAt: NOW });
  assert.equal(voiceReplyOf({ cmd: "count", dishId: "d-dal", dishName: "Dal Tadka", left: 5 }, ctx(), NOW, VOICE_PARAMS), null);
});
