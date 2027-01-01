// The page shows the logo before our code has come (index.html); the film goes on from what stands there, with no jump in its strength.
import { describe, expect, it } from "vitest";
import { CUES, frame, takeOver, type Film } from "../../src/lib/opening";

const none = { card: { x: 20, y: 109, w: 372, h: 600, r: 10 }, top: 128 }, stage = { w: 412, h: 915, night: false };
const strength = (film: Film, t: number) => Number(frame(film, t, stage, none).letters.opacity);
describe("the film takes over the logo of the page", () => {
  for (const film of ["box", "pin"] as const) {
    it(`${film}: a logo that is still coming in goes on at the same strength`, () => { for (const s of [0, 0.1, 0.38, 0.5, 0.8, 0.95]) expect(strength(film, takeOver(film, 200, s))).toBeCloseTo(s, 2); });
    it(`${film}: a logo that stands is whole, and its time counts, up to the moment the letters leave`, () => {
      expect(takeOver(film, 50, 1)).toBe(CUES[film].inn[1]);
      expect(takeOver(film, 800, 1)).toBeCloseTo(0.8);
      expect(takeOver(film, 9000, 1)).toBe(CUES[film].let[0]);
      for (const ms of [50, 800, 9000]) expect(strength(film, takeOver(film, ms, 1))).toBe(1);
    });
  }
});
