import { test } from "node:test";
import assert from "node:assert/strict";
import { briefOf } from "./briefPage";
import { BRIEF_PARAMS } from "./brief.params";
import type { BriefLine, BriefMark } from "./brief";

const L = (text: string, mark: BriefMark): BriefLine => ({ text, mark });
const none = { cameIn: [] as BriefLine[], missing: [] as BriefLine[], models: [] as BriefLine[] };

test("the top line counts bad and watch", () => {
  const b = briefOf("2026-12-10", { cameIn: [L("a", "bad")], missing: [L("b", "bad"), L("c", "watch")], models: [] }, [], BRIEF_PARAMS);
  assert.equal(b.top, "3 things need you today.");
  assert.equal(briefOf("2026-12-10", { ...none, models: [L("c", "watch")] }, [], BRIEF_PARAMS).top, "1 thing needs you today.");
});

test("worst first, stable", () => {
  const b = briefOf("2026-12-10", { ...none, missing: [L("o", "ok"), L("w1", "watch"), L("b", "bad"), L("n", "none"), L("w2", "watch")] }, [], BRIEF_PARAMS);
  assert.deepEqual(b.parts[1].lines.map((l) => l.text), ["b", "w1", "w2", "n", "o"]);
});

test("a long part is cut", () => {
  const eight = Array.from({ length: 8 }, (_, i) => L(`w${i}`, "watch"));
  const b = briefOf("2026-12-10", { ...none, cameIn: eight }, [], BRIEF_PARAMS);
  assert.deepEqual(b.parts[0].lines, [...eight.slice(0, 5), L("3 more lines.", "none")]);
  assert.equal(b.top, "8 things need you today.");
  const six = briefOf("2026-12-10", { ...none, cameIn: eight.slice(0, 6) }, [], BRIEF_PARAMS);
  assert.deepEqual(six.parts[0].lines[5], L("1 more line.", "none"));
});

test("lines from other epics sit in came_in word for word", () => {
  const extra = "7 orders we could not take: 4 sold out, 2 closed, 1 outside the area.";
  const b = briefOf("2026-12-10", { ...none, cameIn: [L("40 orders.", "ok")] }, [extra, "  "], BRIEF_PARAMS);
  assert.deepEqual(b.parts[0].lines, [L(extra, "none"), L("40 orders.", "ok")]);
});

test("a calm day", () => {
  const b = briefOf("2026-12-10", { cameIn: [L("a", "ok")], missing: [L("b", "none")], models: [] }, [], BRIEF_PARAMS);
  assert.equal(b.top, "Nothing needs you today.");
  assert.equal(b.title, "Thu 10 Dec");
  assert.equal(b.version, BRIEF_PARAMS.version);
  assert.equal(b.day, "2026-12-10");
  assert.deepEqual(b.parts.map((p) => p.name), ["came_in", "missing", "models"]);
});
