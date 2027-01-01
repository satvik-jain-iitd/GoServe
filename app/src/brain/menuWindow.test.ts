import { test } from "node:test";
import assert from "node:assert/strict";
import { menuWindowOf, type MenuSaleLine } from "./menuWindow";

const line = (p: Partial<MenuSaleLine>): MenuSaleLine => ({ kitchenId: "k1", placedAt: "2026-12-11T13:00:00+05:30", dishId: "veg-thali", plates: 1, pricePaise: 12000, ...p });
const lines = [
  line({ dishId: "veg-thali", plates: 2, pricePaise: 12000 }),
  line({ dishId: "veg-thali", plates: 1, pricePaise: 13000 }),
  line({ dishId: "paneer-roll", plates: 1, pricePaise: 9000 }),
];
const byId = <T extends { dishId: string }>(ds: T[], id: string) => ds.find((d) => d.dishId === id);

test("plates and paise add up per dish", () => {
  const { dishes } = menuWindowOf(lines, ["veg-thali", "paneer-roll"]);
  assert.deepEqual({ ...byId(dishes, "veg-thali"), share: 0 }, { dishId: "veg-thali", plates: 3, paise: 37000, share: 0 });
  assert.deepEqual({ ...byId(dishes, "paneer-roll"), share: 0 }, { dishId: "paneer-roll", plates: 1, paise: 9000, share: 0 });
});

test("shares are plates over all plates", () => {
  const { dishes } = menuWindowOf(lines, ["veg-thali", "paneer-roll"]);
  assert.equal(byId(dishes, "veg-thali")?.share, 0.75);
  assert.equal(byId(dishes, "paneer-roll")?.share, 0.25);
});

test("a bad line is skipped and listed", () => {
  const noPlates = line({ plates: 0 }), noPrice = line({ pricePaise: 0 });
  const { dishes, badLines } = menuWindowOf([...lines, noPlates, noPrice], ["veg-thali", "paneer-roll"]);
  assert.deepEqual(badLines, [noPlates, noPrice]);
  assert.deepEqual(byId(dishes, "veg-thali"), { dishId: "veg-thali", plates: 3, paise: 37000, share: 0.75 });
});

test("a menu dish with no line shows 0", () => {
  const { dishes } = menuWindowOf([line({ dishId: "paneer-roll" })], ["paneer-roll", "dal-tadka"]);
  assert.deepEqual(byId(dishes, "dal-tadka"), { dishId: "dal-tadka", plates: 0, paise: 0, share: 0 });
});

test("dishes come in menu order, then sold dishes not on the menu", () => {
  const { dishes } = menuWindowOf([line({ dishId: "c" }), line({ dishId: "a" })], ["b", "a"]);
  assert.deepEqual(dishes.map((d) => d.dishId), ["b", "a", "c"]);
});

test("no plate at all gives share 0, not a broken number", () => {
  assert.deepEqual(menuWindowOf([], ["b"]).dishes, [{ dishId: "b", plates: 0, paise: 0, share: 0 }]);
});
