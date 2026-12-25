import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceConfirmOf, voicePendingOf, type VoicePending } from "./voicePending";
import { VOICE_PARAMS } from "./voice.params";

const at = (hms: string, d = "12") => new Date(`2026-12-${d}T${hms.length === 5 ? hms + ":00" : hms}+05:30`).toISOString();
const count = (left: number) => ({ cmd: "count" as const, dishId: "d-dal", dishName: "Dal Tadka", left });
const pending = (): VoicePending => {
  const r = voicePendingOf(count(5), at("21:00:00"), VOICE_PARAMS);
  assert.ok(r.ok);
  return r.pending;
};

test("a count is read back first", () => {
  const p = pending();
  assert.equal(p.readBack.text, "Dal Tadka 5 bacha. Sahi hai?");
  assert.equal(p.readBack.key, "answer:count:d-dal");
  assert.equal(p.readBack.kind, "answer");
  assert.deepEqual(Object.keys(p).sort(), ["dishId", "dishName", "heardAt", "left", "readBack"]);
});

test("a yes in time makes the count", () => {
  const want = (tap: string) => ({ dishId: "d-dal", dishName: "Dal Tadka", left: 5, heardAt: at("21:00:00"), confirmedAt: at(tap) });
  assert.deepEqual(voiceConfirmOf(pending(), at("21:00:20"), VOICE_PARAMS), want("21:00:20"));
  assert.deepEqual(voiceConfirmOf(pending(), at("21:00:30"), VOICE_PARAMS), want("21:00:30"));
});

test("a late tap is dropped", () => {
  assert.equal(voiceConfirmOf(pending(), at("21:00:31"), VOICE_PARAMS), null);
});

test("a tap before the count was heard is dropped", () => {
  assert.equal(voiceConfirmOf(pending(), at("20:59:59"), VOICE_PARAMS), null);
});

test("too many is refused", () => {
  assert.deepEqual(voicePendingOf(count(900), at("21:00:00"), VOICE_PARAMS), { ok: false, why: "count is over 500" });
  assert.deepEqual(voicePendingOf(count(500), at("21:00:00"), VOICE_PARAMS).ok, true);
  for (const left of [-1, 2.5]) assert.deepEqual(voicePendingOf(count(left), at("21:00:00"), VOICE_PARAMS), { ok: false, why: "count must be a whole number, 0 or more" });
});
