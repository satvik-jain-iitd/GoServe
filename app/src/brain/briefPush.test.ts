import { test } from "node:test";
import assert from "node:assert/strict";
import { briefPushText } from "./briefPush";
import { briefOf } from "./briefPage";
import { BRIEF_PARAMS } from "./brief.params";

const SHAPE = /^(Nothing needs you today|\d+ things? needs? you today)\. Tap to read\.$/;

test("the count and nothing else", () => {
  const b = briefOf("2026-12-10", { cameIn: [{ text: "Rs 900 lost", mark: "bad" }], missing: [{ text: "x", mark: "bad" }], models: [] }, [], BRIEF_PARAMS);
  const t = briefPushText(b);
  assert.equal(t, "2 things need you today. Tap to read.");
  assert.match(t, SHAPE);
});

test("a calm day", () => {
  const b = briefOf("2026-12-10", { cameIn: [{ text: "a", mark: "ok" }], missing: [], models: [] }, [], BRIEF_PARAMS);
  assert.equal(briefPushText(b), "Nothing needs you today. Tap to read.");
  assert.match(briefPushText(b), SHAPE);
});
