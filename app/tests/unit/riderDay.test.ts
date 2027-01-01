import { describe, expect, it } from "vitest";
import { addressText } from "../../src/lib/pinMap";
import { doorLines, mapsTo, phoneWords, spoken } from "../../src/lib/riderDay";

describe("the door in the order he needs it (CR-0119)", () => {
  const at = (house: string, landmark: string, words: string) => doorLines({ address: addressText(house, landmark, words), landmark });
  it("the landmark is the large line and is not read twice", () => {
    expect(at("Flat 4, 2nd floor", "the park gate", "Green Park")).toEqual({ mark: "Near the park gate", line: "Flat 4, 2nd floor, Green Park" });
    expect(at("Flat 4", "Near the park gate", "Green Park")).toEqual({ mark: "Near the park gate", line: "Flat 4, Green Park" });
    expect(at("12, Lane 3", "opposite the school", "Green Park")).toEqual({ mark: "Opposite the school", line: "12, Lane 3, Green Park" });
    expect(at("Flat 4", "Sharma Sweets, gate 2 (blue)", "Green Park")).toEqual({ mark: "Near Sharma Sweets, gate 2 (blue)", line: "Flat 4, Green Park" });
  });
  it("without a landmark the address itself is the large line, and nothing is lost", () => {
    expect(doorLines({ address: "Flat 4, Green Park" })).toEqual({ mark: "Flat 4, Green Park", line: "" });
    expect(doorLines({ address: "Flat 4, Green Park", landmark: " " }).line).toBe("");
    expect(doorLines({ address: "Park gate house, Green Park", landmark: "park gate" }).line).toBe("Park gate house, Green Park");   // only a whole part goes
    expect(doorLines({ address: null, landmark: null })).toEqual({ mark: "", line: "" });
  });
});
describe("small words", () => {
  it("a code is said in two groups, a number too", () => { expect([spoken("475293"), spoken("4752"), phoneWords("+919876500000"), phoneWords("112")]).toEqual(["475 293", "4752", "98765 00000", "112"]); });
  it("the way to a place needs both numbers", () => { expect(mapsTo({ lat: 28.5, lng: 77.2 })).toBe("https://www.google.com/maps/dir/?api=1&destination=28.5,77.2&travelmode=two-wheeler"); expect(mapsTo({ lat: 28.5, lng: null })).toBeNull(); expect(mapsTo(null)).toBeNull(); });
});
