// 9-S12: the golden set of the next-kitchen picker, one made-up city. The answers are written by hand, not from a run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEXT_KITCHEN_GOLDEN as G } from "./golden/nextKitchen.golden";
import { NEXT_KITCHEN_PARAMS } from "./nextKitchen.params";
import { nextKitchenPick } from "./nextKitchenPick";

const r1 = (x: number) => Math.round(x * 10) / 10;

test("the rank is the written rank", () => {
  const r = nextKitchenPick(G.input, NEXT_KITCHEN_PARAMS).ranked;
  assert.deepEqual(r.map((x) => x.placeId), G.rank);
  assert.deepEqual(r.map((x) => x.score), [19, 18, 6]);
  assert.deepEqual(r.map((x) => x.rentPerPointPaise), [157895, 138889, 333333]);
});

test("the bands match to one decimal", () => {
  for (const x of nextKitchenPick(G.input, NEXT_KITCHEN_PARAMS).ranked) {
    const c = x.band.chose;
    assert.deepEqual({ lo: r1(c.lo), mid: r1(c.mid), hi: r1(c.hi) }, G.bands[x.placeId], x.placeId);
    assert.equal(c.note, "too few to trust");
  }
});

test("a served pin adds nothing anywhere", () => {
  const input = { ...G.input, kitchens: G.input.kitchens.map((k) => ({ ...k, pinCodes: ["800001"] })) };
  const r = nextKitchenPick(input, NEXT_KITCHEN_PARAMS).ranked;
  assert.deepEqual(r.map((x) => x.placeId), G.servedVariant.rank);
  assert.equal(r.find((x) => x.placeId === "p1")?.score, G.servedVariant.p1Score);
});

test("no centre is named, and the set is made up", () => {
  assert.deepEqual(nextKitchenPick(G.input, NEXT_KITCHEN_PARAMS).noCentre, ["800008"]);
  assert.equal(G.madeUp, true);
});
