import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceDishOf, voiceWordOf, type VoiceDish } from "./voiceDish";
import { VOICE_PARAMS } from "./voice.params";

const menu: VoiceDish[] = [{ dishId: "d-dal", name: "Dal Tadka" }, { dishId: "d-jeera", name: "Jeera Rice" }, { dishId: "d-roti", name: "Roti" }];

test("a small slip still finds the dish", () => {
  assert.deepEqual(voiceDishOf("daal tadka", menu, VOICE_PARAMS), { dishId: "d-dal", name: "Dal Tadka" });
  assert.equal(voiceDishOf("dal tarka", menu, VOICE_PARAMS)?.dishId, "d-dal");
});

test("a dish not on the menu is null", () => {
  assert.equal(voiceDishOf("paneer", menu, VOICE_PARAMS), null);
  assert.equal(voiceDishOf("", menu, VOICE_PARAMS), null);
  assert.equal(voiceDishOf("roti", [], VOICE_PARAMS), null);
});

test("a tie is null", () => {
  assert.equal(voiceDishOf("aloo", [{ dishId: "d-ap", name: "Aloo Paratha" }, { dishId: "d-ag", name: "Aloo Gobi" }], VOICE_PARAMS), null);
});

test("half the words is enough", () => {
  assert.equal(voiceDishOf("jeera", menu, VOICE_PARAMS)?.dishId, "d-jeera");
  assert.equal(voiceDishOf("rice", menu, VOICE_PARAMS)?.dishId, "d-jeera");
  assert.equal(voiceDishOf("jeera", menu, { ...VOICE_PARAMS, minDishScore: 0.6 }), null);
});

test("spelling is folded", () => {
  assert.equal(voiceWordOf("Daal"), "dal");
  assert.equal(voiceWordOf("Aloo"), "alu");
  assert.equal(voiceWordOf("Jeera"), "jira");
});
