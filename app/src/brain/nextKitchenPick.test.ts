// 9-S22: the whole picker in one call.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEXT_KITCHEN_PARAMS } from "./nextKitchen.params";
import { nextKitchenPick, type NextKitchenPickIn } from "./nextKitchenPick";

const IN: NextKitchenPickIn = {
  now: "2026-12-11T10:00:00+05:30",
  pinDays: [{ pin: "800020", day: "2026-12-11", lookedNotAsked: 2, askers: 1 }, { pin: "800099", day: "2026-12-11", lookedNotAsked: 4, askers: 2 }],
  centres: { "800020": { lat: 25.6 + 1.1 / 111.195, lng: 85.2 } },
  kitchens: [{ id: "k1", pinCodes: [], lat: 25.612, lng: 85.1215, radiusM: 2500 }],
  places: [{ id: "p1", name: "Kankarbagh", lat: 25.6, lng: 85.2, rentPaise: 3000000 }],
};

test("it ranks with a band", () => {
  const r = nextKitchenPick(IN, NEXT_KITCHEN_PARAMS).ranked[0];
  assert.deepEqual([r.placeId, r.rank, r.score, r.rentPerPointPaise, r.band.ruleVersion], ["p1", 1, 5, 600000, "next_kitchen@1"]);
  assert.deepEqual([r.band.chose.people, r.askers, r.lookedNotAsked], [1.67, 1, 2]);
});

test("no centre is named, never guessed", () => {
  const out = nextKitchenPick(IN, NEXT_KITCHEN_PARAMS);
  assert.deepEqual(out.noCentre, ["800099"]);
  for (const r of out.ranked) assert.ok(!r.pins.some((x) => x.pin === "800099"));
  assert.deepEqual(out.pins.map((p) => p.pin), ["800099", "800020"]);
});

test("same input, same answer", () => {
  assert.deepEqual(nextKitchenPick(IN, NEXT_KITCHEN_PARAMS), nextKitchenPick(IN, NEXT_KITCHEN_PARAMS));
});
