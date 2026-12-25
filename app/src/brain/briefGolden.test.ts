// F5-S11: three made-up days with their exact brief text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { briefText } from "./brief";
import { BRIEF_PARAMS } from "./brief.params";
import { briefOfInputs } from "./briefOfInputs";
import { BRIEF_GOLDEN } from "./golden/brief.golden";

const day = (id: string) => {
  const d = BRIEF_GOLDEN.find((g) => g.id === id);
  if (!d) throw new Error(id);
  return d;
};
const textOf = (id: string) => briefText(briefOfInputs(day(id).inputs, BRIEF_PARAMS));

test("three made-up days", () => {
  assert.deepEqual(BRIEF_GOLDEN.map((d) => [d.id, d.madeUp]), [["normal", true], ["empty", true], ["broken", true]]);
});

test("the normal day reads word for word", () => {
  assert.equal(day("normal").text, "Thu 10 Dec\n1 thing needs you today.\n\nWhat came in\n[ok] HSR Test Kitchen: 40 orders (last week 32). 36 delivered, 4 cancelled.\n[ok] 31 of 36 delivered on time (86%).\n\nWhat is missing\n[watch] 34 of 40 orders are clean (85%).\n[none] Most marked: Ready tapped at pick-up (3).\n[ok] Every decision left a full line.\n\nHow models did\n[none] No model is watching yet. The rule makes every decision.");
  assert.equal(textOf("normal"), day("normal").text);
  assert.equal(day("normal").inputs.lines?.length, 160);
});

test("the empty day has one thing", () => {
  const b = briefOfInputs(day("empty").inputs, BRIEF_PARAMS);
  assert.equal(b.top, "1 thing needs you today.");
  assert.deepEqual(b.parts.flatMap((p) => p.lines).filter((l) => l.mark === "watch").map((l) => l.text), ["No order came in."]);
  assert.equal(textOf("empty"), day("empty").text);
});

test("the broken day says what is missing", () => {
  const t = textOf("broken");
  assert.ok(t.includes("[bad] The night check did not run."), t);
  assert.ok(t.includes("[bad] The decision diary is not recorded yet."), t);
  assert.equal(t.split("\n")[1], "2 things need you today.");
  assert.equal(t, day("broken").text);
});

test("no clock, no network, no chance", () => {
  for (const d of BRIEF_GOLDEN) assert.equal(textOf(d.id), textOf(d.id), d.id);
  const files = [join(__dirname, "golden", "brief.golden.ts"),
    ...readdirSync(__dirname).filter((f) => /^brief.*\.ts$/.test(f) && !f.endsWith(".test.ts")).map((f) => join(__dirname, f))];
  assert.ok(files.length > 10, String(files.length));
  for (const f of files) assert.doesNotMatch(readFileSync(f, "utf8"), /Date\.now\(|new Date\(\)|Math\.random\(|fetch\(/, f);
});
