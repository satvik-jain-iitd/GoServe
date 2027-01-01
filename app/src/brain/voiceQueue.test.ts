import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceNext } from "./voiceQueue";
import type { VoiceLine, VoiceLineKind } from "./voiceLine";
import { VOICE_PARAMS } from "./voice.params";

const at = (hms: string, d = "12") => new Date(`2026-12-${d}T${hms.length === 5 ? hms + ":00" : hms}+05:30`).toISOString();
const line = (kind: VoiceLineKind, key: string, hm: string): VoiceLine => ({ kind, key, text: "x", madeAt: at(hm) });
const sb = line("start_batch", "start_batch:d1", "12:00");
const no = line("new_order", "new_order:o2", "12:00");
const ca = line("cancelled", "cancelled:o1", "12:00");

test("the most urgent kind first", () => {
  const now = at("12:00");
  assert.equal(voiceNext([sb, no, ca], [], now, VOICE_PARAMS).next?.kind, "cancelled");
  assert.equal(voiceNext([sb, no], [], now, VOICE_PARAMS).next?.kind, "new_order");
  assert.equal(voiceNext([sb], [], now, VOICE_PARAMS).next?.kind, "start_batch");
  assert.equal(voiceNext([sb, no, ca, line("answer", "answer:x", "12:00")], [], now, VOICE_PARAMS).next?.kind, "answer");
});

test("the same key is not said again inside the gap", () => {
  const said = [{ key: "cancelled:o1", at: at("12:00:00") }, { key: "cancelled:o1", at: at("11:58:00") }]; // the newest said time counts, whatever the order
  assert.deepEqual(voiceNext([ca], said, at("12:00:40"), VOICE_PARAMS), { next: null, dropped: [] });
  assert.deepEqual(voiceNext([ca], said, at("12:01:00"), VOICE_PARAMS), { next: ca, dropped: [] });
});

test("an old line is dropped", () => {
  assert.deepEqual(voiceNext([no], [], at("12:06"), VOICE_PARAMS), { next: null, dropped: [no] });
  assert.deepEqual(voiceNext([no], [], at("12:05"), VOICE_PARAMS), { next: no, dropped: [] });
});

test("an empty queue", () => {
  assert.deepEqual(voiceNext([], [], at("12:00"), VOICE_PARAMS), { next: null, dropped: [] });
});

test("the same kind goes oldest first", () => {
  const later = line("new_order", "new_order:o3", "12:01");
  assert.equal(voiceNext([later, no], [], at("12:02"), VOICE_PARAMS).next, no);
});
