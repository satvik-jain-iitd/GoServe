import { describe, expect, it } from "vitest";
import { chooseKitchen, type AreaKitchen } from "../../src/lib/area";
import { distanceM, isPoint, tooRough } from "../../src/lib/geo";

const k = (id: string, lat: number, lng: number): AreaKitchen => ({ id, name: id, pin_codes: ["110016"], lat, lng, open: true, active: true });
describe("the nearest kitchen is the nearest in metres", () => {
  it("does not mistake a degree north for a degree east (2,502 m north against 2,294 m east at Delhi)", () => {
    const me = { lat: 28.55, lng: 77.2 }, north = k("a-north", 28.5725, 77.2), east = k("b-east", 28.55, 77.2235);
    expect(distanceM(me, { lat: 28.5725, lng: 77.2 })).toBeGreaterThan(distanceM(me, { lat: 28.55, lng: 77.2235 }));
    expect(chooseKitchen([north, east], "110016", me)).toMatchObject({ kind: "ok", kitchen: { id: "b-east" } });
  });
});
describe("what counts as a point", () => {
  it("0,0, a missing half and a place off the earth are no point", () => {
    for (const p of [null, undefined, { lat: 0, lng: 0 }, { lat: null, lng: 77 }, { lat: NaN, lng: 77 }, { lat: 91, lng: 77 }, { lat: 28, lng: 181 }]) expect(isPoint(p)).toBe(false);
    expect(isPoint({ lat: 28.55, lng: 77.2 })).toBe(true);
  });
  it("a reading rougher than a kilometre picks no kitchen; one without an accuracy is taken as it is", () => { expect([tooRough(2500), tooRough(1000), tooRough(35), tooRough(null), tooRough(undefined)]).toEqual([true, false, false, false, false]); });
});
