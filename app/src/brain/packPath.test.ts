import { test } from "node:test";
import assert from "node:assert/strict";
import { packPathOf } from "./packPath";

test("the path is made of ids and the India day", () => {
  assert.equal(packPathOf("k-1", "o-1", 1, "2026-12-11T20:00:00Z"), "pack/k-1/2026-12-12/o-1-1.jpg");
});

test("an India morning stays on its day", () => {
  assert.equal(packPathOf("k-1", "o-1", 1, "2026-12-11T05:00:00Z"), "pack/k-1/2026-12-11/o-1-1.jpg");
});

test("the photo number is the last part", () => {
  assert.ok((packPathOf("k-1", "o-1", 2, "2026-12-11T05:00:00Z") as string).endsWith("o-1-2.jpg"));
});

test("an odd id is refused", () => {
  for (const id of ["o/1", "../o", "o 1", ""]) {
    assert.deepEqual(packPathOf("k-1", id, 1, "2026-12-11T05:00:00Z"), { refused: "bad_id" }, id);
    assert.deepEqual(packPathOf(id, "o-1", 1, "2026-12-11T05:00:00Z"), { refused: "bad_id" }, id);
  }
  const uuid = "3f2a9c1e-0b4d-4e6a-9f00-1a2b3c4d5e6f";
  assert.equal(packPathOf("k-1", uuid, 1, "2026-12-11T05:00:00Z"), `pack/k-1/2026-12-11/${uuid}-1.jpg`);
});

test("the number is 1 to 10", () => {
  for (const n of [0, 11, 1.5]) assert.deepEqual(packPathOf("k-1", "o-1", n, "2026-12-11T05:00:00Z"), { refused: "bad_number" }, String(n));
  assert.equal(typeof packPathOf("k-1", "o-1", 10, "2026-12-11T05:00:00Z"), "string");
});
