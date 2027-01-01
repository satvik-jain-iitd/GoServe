import { test } from "node:test";
import assert from "node:assert/strict";
import { BRIEF_KIND_WORDS, BRIEF_MARKS, briefLine, briefText, emptyBrief } from "./brief";
import { DECISION_KINDS } from "./diary";

test("a line keeps its text and mark", () => {
  assert.deepEqual(briefLine("40 orders came in.", "ok"), { text: "40 orders came in.", mark: "ok" });
});

test("an empty or blank text is refused", () => {
  assert.deepEqual(briefLine("  ", "ok"), { refused: "empty_text" });
  assert.deepEqual(briefLine("", "ok"), { refused: "empty_text" });
});

test("an unknown mark is refused", () => {
  assert.deepEqual(briefLine("x", "red"), { refused: "bad_mark" });
  for (const m of BRIEF_MARKS) assert.deepEqual(briefLine("x", m), { text: "x", mark: m });
});

test("a brief has three parts in order", () => {
  const b = emptyBrief("2026-12-10", "brief@1", "Thu 10 Dec");
  assert.deepEqual(b.parts.map((p) => p.name), ["came_in", "missing", "models"]);
  assert.deepEqual(b.parts.map((p) => p.title), ["What came in", "What is missing", "How models did"]);
  assert.equal(b.top, "");
  assert.equal(b.day, "2026-12-10");
  assert.equal(b.version, "brief@1");
});

test("the text form", () => {
  const b = emptyBrief("2026-12-10", "brief@1", "Thu 10 Dec");
  b.top = "Nothing needs you today.";
  b.parts[0].lines.push({ text: "40 orders came in.", mark: "ok" });
  assert.equal(briefText(b), "Thu 10 Dec\nNothing needs you today.\n\nWhat came in\n[ok] 40 orders came in.\n\nWhat is missing\n\nHow models did");
});

test("the show order of marks, and a word for every kind", () => {
  assert.deepEqual([...BRIEF_MARKS], ["bad", "watch", "none", "ok"]);
  for (const k of DECISION_KINDS) assert.ok(BRIEF_KIND_WORDS[k]);
  assert.equal(BRIEF_KIND_WORDS.rider_choice, "Rider choice");
});
