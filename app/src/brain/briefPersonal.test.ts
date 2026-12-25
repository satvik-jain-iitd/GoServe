import { test } from "node:test";
import assert from "node:assert/strict";
import { briefText, emptyBrief, type Brief } from "./brief";
import { BRIEF_PARAMS } from "./brief.params";
import { briefOfInputs } from "./briefOfInputs";
import { briefPersonalCheck } from "./briefPersonal";
import { BRIEF_GOLDEN } from "./golden/brief.golden";

const normal = BRIEF_GOLDEN.find((d) => d.id === "normal")!.inputs;
const withCameIn = (...texts: string[]): Brief => {
  const b = emptyBrief("2026-12-10", "brief@1", "Thu 10 Dec");
  b.parts[0].lines = texts.map((text) => ({ text, mark: "ok" }));
  return b;
};

test("a name or phone on a row never reaches a line", () => {
  const rows = normal.rows!.map((r) => ({ ...r, customer_name: "Asha Devi", customer_phone: "9800000010" }) as never);
  const b = briefOfInputs({ ...normal, rows }, BRIEF_PARAMS);
  const t = briefText(b);
  assert.equal(t.includes("Asha Devi"), false);
  assert.equal(t.includes("9800000010"), false);
  assert.deepEqual(briefPersonalCheck(b), []);
});

test("a 10 digit number is caught", () => {
  assert.deepEqual(briefPersonalCheck(withCameIn("Call 9800000010.")), ["phone:came_in:0"]);
  for (const t of ["Call +919800000010.", "Call +91 9800000010", "Call 09800000010", "Call 919800000010", "Call 98000 00010", "Call 98000-00010", "Call +91 98000 00010", "Call 98 00 00 00 10"]) assert.deepEqual(briefPersonalCheck(withCameIn(t)), ["phone:came_in:0"], t);
  for (const t of ["12 of 40 orders kept the promise.", "Rs 900 lost on 2026-12-10.", "3 4 5 6 7 8 9 orders"]) assert.deepEqual(briefPersonalCheck(withCameIn(t)), [], t);
});

test("a map point is caught", () => {
  assert.deepEqual(briefPersonalCheck(withCameIn("25.6093, 85.1376")), ["point:came_in:0"]);
  assert.deepEqual(briefPersonalCheck(withCameIn("31 of 36 delivered on time (86%).")), []);
});

test("the golden normal day passes", () => {
  assert.deepEqual(briefPersonalCheck(briefOfInputs(normal, BRIEF_PARAMS)), []);
});
