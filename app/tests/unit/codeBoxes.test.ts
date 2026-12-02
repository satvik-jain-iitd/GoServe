// Story 1942: the code boxes follow the length of the code (6 now, 4 for an order made before), and no text says "4 digit".
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { CodeBoxes } from "../../src/ui/CodeBoxes";
import { parseCodeLength } from "../../src/lib/handoverCode";

const boxes = (props: Record<string, unknown>) => (renderToStaticMarkup(createElement(CodeBoxes, { resetKey: 0, onFull: () => {}, ...props })).match(/<input/g) ?? []).length;

describe("CodeBoxes (story 1942)", () => {
  it("draws six boxes by default", () => expect(boxes({})).toBe(6));
  it("draws as many boxes as the code is long: an old order keeps four", () => { expect(boxes({ length: 4 })).toBe(4); expect(boxes({ length: 6 })).toBe(6); });
});

describe("parseCodeLength (story 1942)", () => {
  it("takes 4 to 6, anything else is the current 6", () => {
    expect(parseCodeLength(4)).toBe(4);
    expect(parseCodeLength(6)).toBe(6);
    for (const bad of [null, undefined, "6", 3, 7, 0, NaN, {}]) expect(parseCodeLength(bad)).toBe(6);
  });
});

describe("the words (story 1942)", () => {
  it("no code sheet or box says 4 digit or four digit", () => {
    for (const f of ["screens/DoorCodeSheet.tsx", "screens/PickupCodeSheet.tsx", "ui/CodeBoxes.tsx"]) {
      const t = readFileSync(new URL(`../../src/${f}`, import.meta.url), "utf8");
      expect(t.replace(/\/\/[^\n]*/g, ""), f).not.toMatch(/\b4 digit|four digit|fourth digit/i);
    }
  });
});
