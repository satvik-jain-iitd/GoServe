// A2-S25: the keywords of the reason sorter, with a version.
import { test } from "node:test";
import assert from "node:assert/strict";
import { REASON_WORDS_PARAMS } from "./reasonWords.params";
import { stopReasonsFor, type StopActor, type StopCode } from "./stopReason";

const PEOPLE: StopActor[] = ["customer", "kitchen", "admin", "rider"];
const pickable = (a: StopActor) => stopReasonsFor(a).map((r) => r.code).filter((c) => c !== "other");
const all = (c: StopCode) => { const w = REASON_WORDS_PARAMS.words[c]; return w ? [...w.en, ...w.hiLatn, ...w.hiDeva] : []; };
// The sorter's form, written here by hand so this test does not lean on the sorter (A2-S07).
const normal = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();

test("the version is in the agreed form", () => {
  assert.equal(REASON_WORDS_PARAMS.version, "reason_words@1");
  assert.match(REASON_WORDS_PARAMS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
});

test("each pickable code has words in three scripts", () => {
  const codes = PEOPLE.flatMap(pickable);
  assert.equal(new Set(codes).size, 14);
  for (const c of codes) {
    const w = REASON_WORDS_PARAMS.words[c];
    assert.ok(w, c);
    assert.ok(w.en.length >= 1 && w.hiLatn.length >= 1 && w.hiDeva.length >= 1, c);
    assert.ok(all(c).length >= 3, c);
    for (const x of w.hiDeva) assert.match(x, /[ऀ-ॿ]/, `${c} ${x}`);
    for (const x of [...w.en, ...w.hiLatn]) assert.match(x, /^[\x20-\x7E]+$/, `${c} ${x}`);
  }
});

test("no keyword sits under two codes of one actor", () => {
  for (const a of PEOPLE) {
    const seen = new Map<string, StopCode>();
    for (const c of pickable(a)) for (const x of all(c)) {
      assert.equal(seen.has(x) && seen.get(x) !== c, false, `${a}: ${x} under ${seen.get(x)} and ${c}`);
      seen.set(x, c);
    }
  }
});

test("every keyword is in normal form", () => {
  for (const c of Object.keys(REASON_WORDS_PARAMS.words) as StopCode[]) for (const x of all(c)) assert.equal(x, normal(x), `${c} ${x}`);
  assert.equal(Object.isFrozen(REASON_WORDS_PARAMS), true);
});
