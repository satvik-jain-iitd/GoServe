import { test } from "node:test";
import assert from "node:assert/strict";
import { pinGap } from "./pinGap";
import { DOOR_PARAMS } from "./door.params";

const P = { ...DOOR_PARAMS, version: "true_door@0" };
const pin = { lat: 25.617, lng: 85.117 };

test("80 m from the pin is off", () => {
  assert.deepEqual(pinGap(pin, { lat: 25.61772, lng: 85.117 }, P), { metres: 80, verdict: "off" });
});

test("20 m from the pin is ok, and exactly the line is ok", () => {
  assert.deepEqual(pinGap(pin, { lat: 25.61718, lng: 85.117 }, P), { metres: 20, verdict: "ok" });
  assert.equal(pinGap(pin, { lat: 25.61772, lng: 85.117 }, { ...P, wrongPinM: 80 }).verdict, "ok");
});

test("no pin", () => {
  assert.deepEqual(pinGap(null, { lat: 25.61772, lng: 85.117 }, P), { metres: null, verdict: "no_pin" });
});

test("no stop", () => {
  assert.deepEqual(pinGap(pin, null, P), { metres: null, verdict: "no_stop" });
});
