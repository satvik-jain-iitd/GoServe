import { test } from "node:test";
import assert from "node:assert/strict";
import { doorFixValid, doorMetres } from "./doorFix";

const fix = { at: "2026-12-11T13:04:50+05:30", lat: 25.6177, lng: 85.117 };

test("a fix with a real time and a place on earth is valid", () => {
  assert.equal(doorFixValid(fix), true);
});

test("a fix off the earth, with no time, or with no number is not valid", () => {
  assert.equal(doorFixValid({ ...fix, lat: 95 }), false);
  assert.equal(doorFixValid({ ...fix, lng: -181 }), false);
  assert.equal(doorFixValid({ ...fix, at: "soon" }), false);
  assert.equal(doorFixValid({ ...fix, lng: NaN }), false);
});

test("the metres between two points", () => {
  assert.equal(Math.round(doorMetres({ lat: 25.617, lng: 85.117 }, { lat: 25.61772, lng: 85.117 })), 80);
  assert.equal(doorMetres({ lat: 25.617, lng: 85.117 }, { lat: 25.617, lng: 85.117 }), 0);
});
