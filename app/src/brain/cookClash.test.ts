// 5-S06: flag when the plan needs more pots at one time than the kitchen has.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cookClashesOf, type PotUse } from "./cookClash";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const use = (dishName: string, batches: number, from: string, to: string): PotUse => ({ dishName, batches, from: at(from), to: at(to) });

const dal = use("Dal Tadka", 3, "11:10", "11:50");

test("5 pots from 11:20 to 11:50 with a limit of 4 is one clash", () => {
  assert.deepEqual(cookClashesOf([use("Jeera Rice", 2, "11:20", "11:50"), dal], 4), {
    limitKnown: true,
    clashes: [{ from: at("11:20"), to: at("11:50"), needs: 5, limit: 4, dishes: ["Dal Tadka", "Jeera Rice"] }],
  });
});

test("4 pots with a limit of 4 is no clash", () => {
  assert.deepEqual(cookClashesOf([dal, use("Jeera Rice", 1, "11:20", "11:50")], 4).clashes, []);
});

test("one ends as the other starts: no clash", () => {
  assert.deepEqual(cookClashesOf([dal, use("Aloo Gobi", 2, "11:50", "12:20")], 4).clashes, []);
});

test("two clash pieces that touch become one, with the larger need", () => {
  const uses = [dal, use("Jeera Rice", 2, "11:20", "11:50"), use("Aloo Gobi", 1, "11:30", "11:40")];
  assert.deepEqual(cookClashesOf(uses, 4).clashes, [
    { from: at("11:20"), to: at("11:50"), needs: 6, limit: 4, dishes: ["Aloo Gobi", "Dal Tadka", "Jeera Rice"] },
  ]);
});

test("no limit set: no clash, and limitKnown is false", () => {
  assert.deepEqual(cookClashesOf([dal, use("Jeera Rice", 2, "11:20", "11:50")], null), { limitKnown: false, clashes: [] });
  assert.equal(cookClashesOf([dal], 0).limitKnown, false);
  assert.equal(cookClashesOf([dal], Number.NaN).limitKnown, false);
});
