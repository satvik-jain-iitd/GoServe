import { test } from "node:test";
import assert from "node:assert/strict";
import { FORECAST_PARAMS, forecastParamsCheck } from "./forecast.params";

test("the shipped numbers", () => {
  assert.deepEqual(FORECAST_PARAMS, { version: "forecast@1", weeksBack: 4, minWeeks: 3, specialKinds: ["festival", "exam", "holiday", "heavy_rain", "heat"] });
  assert.ok(Object.isFrozen(FORECAST_PARAMS));
  assert.ok(Object.isFrozen(FORECAST_PARAMS.specialKinds));
  assert.match(FORECAST_PARAMS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
});

test("the shipped numbers pass their own check", () => {
  assert.equal(forecastParamsCheck(FORECAST_PARAMS), null);
});

test("weeksBack 0 is refused", () => {
  assert.equal(forecastParamsCheck({ ...FORECAST_PARAMS, weeksBack: 0 }), "weeksBack must be 1 or more");
});

test("minWeeks above weeksBack is refused", () => {
  assert.equal(forecastParamsCheck({ ...FORECAST_PARAMS, minWeeks: 5, weeksBack: 4 }), "minWeeks cannot be above weeksBack");
});
