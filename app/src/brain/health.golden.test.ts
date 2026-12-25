import { test } from "node:test";
import assert from "node:assert/strict";
import { HEALTH_ORDER_CHECKS } from "./health";
import { HEALTH_PARAMS } from "./health.params";
import { healthCheckOrder } from "./healthCheckOrder";
import { HEALTH_GOLDEN } from "./golden/health.golden";

test("every golden order gets exactly the findings written for it", () => {
  for (const c of HEALTH_GOLDEN) assert.deepEqual(healthCheckOrder(c.order, HEALTH_PARAMS).map((f) => f.check), c.want, c.id);
});

test("every order check shows up in at least one golden want", () => {
  const seen = new Set(HEALTH_GOLDEN.flatMap((c) => c.want));
  for (const name of HEALTH_ORDER_CHECKS) assert.ok(seen.has(name), `no golden order for ${name}`);
});

test("g-01 is clean", () => {
  const g = HEALTH_GOLDEN.find((c) => c.id === "g-01")!;
  assert.deepEqual(g.want, []);
  assert.deepEqual(healthCheckOrder(g.order, HEALTH_PARAMS), []);
});

test("no personal data in the golden file", () => {
  const text = JSON.stringify(HEALTH_GOLDEN);
  for (const key of ["name", "phone", "address", "riderId"]) assert.ok(!text.includes(`"${key}"`), key);
  assert.doesNotMatch(text, /\d{10}/);
});

test("15 cases, g-01 to g-15, all made up, each want sorted", () => {
  assert.deepEqual(HEALTH_GOLDEN.map((c) => c.id), Array.from({ length: 15 }, (_, i) => `g-${String(i + 1).padStart(2, "0")}`));
  for (const c of HEALTH_GOLDEN) {
    assert.equal(c.madeUp, true, c.id);
    assert.deepEqual(c.want, [...c.want].sort(), c.id);
  }
});
