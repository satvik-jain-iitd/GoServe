import { test } from "node:test";
import assert from "node:assert/strict";
import { PACK_SEAL_GOLDEN_V0 } from "./golden/packSeal.golden";

const { cases } = PACK_SEAL_GOLDEN_V0;

test("v0 has 20 made-up cases of kind risk, each with an id, a photo path and a truth", () => {
  assert.equal(PACK_SEAL_GOLDEN_V0.kind, "risk");
  assert.equal(PACK_SEAL_GOLDEN_V0.version, "pack_seal_golden@0");
  assert.equal(cases.length, 20);
  for (const c of cases) {
    assert.equal(c.madeUp, true, c.id);
    assert.ok(c.id && c.seen.photoPath, c.id);
    assert.ok(["sealed", "open", "no_bag"].includes(c.want.bag), c.id);
  }
});

test("the truths are 10 sealed, 6 open and 4 no_bag", () => {
  const n = (b: string) => cases.filter((c) => c.want.bag === b).length;
  assert.deepEqual([n("sealed"), n("open"), n("no_bag")], [10, 6, 4]);
});

test("paths are golden paths with no person in them", () => {
  for (const c of cases) {
    assert.ok(c.seen.photoPath.startsWith("golden/pack/"), c.id);
    assert.match(c.seen.photoPath, /^[a-z0-9/._-]+$/, c.id);
  }
});

test("no id is used twice", () => {
  assert.equal(new Set(cases.map((c) => c.id)).size, 20);
});
