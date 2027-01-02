// Story H10b (#193): the menu sections.
import { describe, expect, it } from "vitest";
import { sectionsOf } from "../../src/lib/home";
import type { Dish } from "../../src/lib/menu";

const d = (id: string, category: string | null, veg = true): Dish => ({ id, name: id, price_paise: 100, image_url: null, image_credit: null, veg, category });

describe("sectionsOf", () => {
  it("groups by category in menu order, leaves the thali out, and names a missing category Menu", () => {
    const s = sectionsOf([d("a", "main"), d("b", "Bread"), d("c", "main"), d("t", "Thali"), d("x", null)]);
    expect(s.map((x) => [x.title, x.dishes.map((y) => y.id)])).toEqual([["Main", ["a", "c"]], ["Bread", ["b"]], ["Menu", ["x"]]]);
  });
});
