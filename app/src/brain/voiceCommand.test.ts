import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceCommandOf } from "./voiceCommand";
import type { VoiceDish } from "./voiceDish";
import { VOICE_PARAMS } from "./voice.params";

const menu: VoiceDish[] = [{ dishId: "d-dal", name: "Dal Tadka" }, { dishId: "d-jeera", name: "Jeera Rice" }, { dishId: "d-roti", name: "Roti" }];
const of = (text: string) => voiceCommandOf(text, menu, VOICE_PARAMS);

test("repeat", () => {
  assert.deepEqual(of("phir se bolo"), { cmd: "repeat" });
  assert.deepEqual(of("Phir se!"), { cmd: "repeat" });
});

test("how much is left to cook", () => {
  assert.deepEqual(of("dal tadka kitna baaki"), { cmd: "left_to_cook", dishId: "d-dal", dishName: "Dal Tadka" });
  assert.deepEqual(of("kitna baaki"), { cmd: "unknown" });
});

test("a count", () => {
  assert.deepEqual(of("dal tadka paanch bacha"), { cmd: "count", dishId: "d-dal", dishName: "Dal Tadka", left: 5 });
  assert.deepEqual(of("roti 12 left"), { cmd: "count", dishId: "d-roti", dishName: "Roti", left: 12 });
});

test("next batch", () => {
  assert.deepEqual(of("agla batch"), { cmd: "next_batch" });
});

test("a phrase must be whole words", () => {
  assert.deepEqual(of("roti 12 leftover"), { cmd: "unknown" });
  assert.deepEqual(of("phirse"), { cmd: "unknown" });
});

test("unknown", () => {
  assert.deepEqual(of("kal milte hain"), { cmd: "unknown" });
  assert.deepEqual(of("paanch bacha"), { cmd: "unknown" });
  assert.deepEqual(of(""), { cmd: "unknown" });
});
