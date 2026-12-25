import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceLeftToCookLine } from "./voiceLeftToCook";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();

test("the plates still to cook", () => {
  assert.deepEqual(voiceLeftToCookLine("Dal Tadka", 20, 12, at("12:00")), { kind: "answer", key: "answer:left_to_cook:Dal Tadka", text: "Dal Tadka: 8 plate baaki", madeAt: at("12:00") });
});

test("more cooked than planned is plan done", () => {
  assert.equal(voiceLeftToCookLine("Dal Tadka", 20, 22, at("12:00")).text, "Dal Tadka: plan poora");
  assert.equal(voiceLeftToCookLine("Dal Tadka", 20, 20, at("12:00")).text, "Dal Tadka: plan poora");
});

test("no plan line", () => {
  assert.equal(voiceLeftToCookLine("Roti", null, 0, at("12:00")).text, "Roti ka plan nahi hai");
});
