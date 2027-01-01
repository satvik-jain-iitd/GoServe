// 11-S05: the four kinds of dish (Kasavana and Smith): star, workhorse, puzzle, weak.
import { test } from "node:test";
import assert from "node:assert/strict";
import { menuKindsOf } from "./menuKinds";
import { MENU_PARAMS } from "./menu.params";

const P = { ...MENU_PARAMS, version: "menu_check@0" };
const four = [
  { dishId: "a", plates: 400, keptPerPlate: 6000 },
  { dishId: "b", plates: 350, keptPerPlate: 3000 },
  { dishId: "c", plates: 150, keptPerPlate: 7000 },
  { dishId: "d", plates: 100, keptPerPlate: 2000 },
];

test("the sells-well line is popularShare over the count", () => {
  assert.equal(menuKindsOf(four, P).popularLine, 0.175);
});

test("the keeps-well line is plate-weighted", () => {
  assert.equal(menuKindsOf(four, P).keptLine, 4700);
});

test("the four kinds", () => {
  assert.deepEqual(menuKindsOf(four, P).kinds.map((k) => k.kind), ["star", "workhorse", "puzzle", "weak"]);
});

test("a thin dish is too_few and left out of the lines", () => {
  const r = menuKindsOf([...four, { dishId: "e", plates: 12, keptPerPlate: 9000 }], P);
  assert.deepEqual(r.kinds[4], { dishId: "e", kind: "too_few" });
  assert.equal(r.popularLine, 0.175);
  assert.equal(r.keptLine, 4700);
  assert.deepEqual(r.kinds.slice(0, 4).map((k) => k.kind), ["star", "workhorse", "puzzle", "weak"]);
});

test("no cost is no_cost", () => {
  const r = menuKindsOf([{ dishId: "x", plates: 300, keptPerPlate: null }, ...four], P);
  assert.deepEqual(r.kinds[0], { dishId: "x", kind: "no_cost" });
  assert.equal(r.popularLine, 0.175);
  assert.equal(r.keptLine, 4700);
});

test("nothing counted gives null lines", () => {
  const r = menuKindsOf([{ dishId: "e", plates: 12, keptPerPlate: 9000 }], P);
  assert.deepEqual(r, { kinds: [{ dishId: "e", kind: "too_few" }], popularLine: null, keptLine: null });
});
