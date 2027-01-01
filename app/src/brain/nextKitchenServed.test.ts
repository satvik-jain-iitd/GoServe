import { test } from "node:test";
import assert from "node:assert/strict";
import { NEXT_KITCHEN_PARAMS as P } from "./nextKitchen.params";
import { nextKitchenMetres, nextKitchenServed, type NextKitchenKitchen } from "./nextKitchenServed";

const K: NextKitchenKitchen = { id: "k1", pinCodes: ["800001"], lat: 25.612, lng: 85.1215, radiusM: 2500 };
const north = (d: number) => ({ lat: 25.612 + d / 111.195, lng: 85.1215 });

test("a pin in the list is served", () => {
  assert.equal(nextKitchenServed("800001", null, [K], P), "served");
});

test("a centre inside the radius is served", () => {
  assert.equal(nextKitchenServed("800020", north(1.2), [K], P), "served");
});

test("a centre outside is unserved", () => {
  assert.equal(nextKitchenServed("800020", north(4.0), [K], P), "unserved");
});

test("no centre and no list is unknown", () => {
  assert.equal(nextKitchenServed("800020", null, [K], P), "unknown");
});

test("no radius means 3000 m", () => {
  const k = { ...K, radiusM: null };
  assert.equal(nextKitchenServed("800020", north(2.8), [k], P), "served");
  assert.equal(nextKitchenServed("800020", north(3.2), [k], P), "unserved");
  const noPlace = { ...K, lat: null };
  assert.equal(nextKitchenServed("800001", north(50), [noPlace], P), "served");
  assert.equal(nextKitchenServed("800020", north(0), [noPlace], P), "unserved");
});

test("the distance is right", () => {
  const m = nextKitchenMetres({ lat: 25, lng: 85 }, { lat: 25.01, lng: 85 });
  assert.ok(Math.abs(m - 1111.95) < 0.1, String(m));
});
