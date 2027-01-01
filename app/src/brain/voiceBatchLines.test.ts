import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceBatchLines, type VoiceBatchIn } from "./voiceBatchLines";
import { VOICE_PARAMS } from "./voice.params";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const wave = (startBy: string, o: Partial<VoiceBatchIn> = {}): VoiceBatchIn => ({ dishId: "d-dal", dishName: "Dal Tadka", portions: 20, startBy, ...o });

test("a wave is said with its start-by time", () => {
  assert.deepEqual(voiceBatchLines([wave(at("11:40"))], at("11:20"), VOICE_PARAMS),
    [{ kind: "start_batch", key: "start_batch:d-dal:" + at("11:40"), text: "11:40 tak Dal Tadka ke 20 plate shuru karo", madeAt: at("11:20") }]);
});

test("only waves inside the look-ahead", () => {
  const lines = voiceBatchLines([wave(at("12:40")), wave(at("11:30"), { dishId: "d-roti", dishName: "Roti" }), wave(at("11:10"))], at("11:00"), VOICE_PARAMS);
  assert.equal(lines.length, 2);
  assert.ok(lines[0].text.startsWith("11:10 tak"));
  assert.ok(lines[1].text.startsWith("11:30 tak Roti"));
});

test("no waves, no lines", () => {
  assert.deepEqual(voiceBatchLines([], at("11:00"), VOICE_PARAMS), []);
});

test("the time is India time across midnight", () => {
  assert.ok(voiceBatchLines([wave(at("00:10", "13"))], at("23:50"), VOICE_PARAMS)[0].text.startsWith("00:10 tak"));
});
