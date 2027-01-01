// 11-S22: the menu check, one row per menu dish, the whole rule in one pure call.
import { test } from "node:test";
import assert from "node:assert/strict";
import { menuCheck, type MenuCheckSeen } from "./menuCheck";
import { MENU_PARAMS } from "./menu.params";
import type { MenuSaleLine } from "./menuWindow";

const P = { ...MENU_PARAMS, version: "menu_check@0" };
const now = "2026-12-10T12:00:00+05:30";
const line = (dishId: string, plates: number, pricePaise: number, placedAt = "2026-12-05T13:00:00+05:30"): MenuSaleLine => ({ kitchenId: "k1", placedAt, dishId, plates, pricePaise });
const cost = (dishId: string, costPaise: number) => ({ dishId, costPaise, fromDay: "2026-11-01", savedAt: "2026-11-01T09:00:00+05:30" });
const seen = (over: Partial<MenuCheckSeen> = {}): MenuCheckSeen => ({
  now, kitchenId: "k1",
  menu: [{ dishId: "veg-thali", pricePaise: 12000 }, { dishId: "paneer-roll", pricePaise: 9000 }],
  lines: [line("veg-thali", 30, 12000), line("paneer-roll", 5, 9000)],
  costs: [cost("veg-thali", 7800), cost("paneer-roll", 5000)],
  ratings: [],
  ...over,
});

test("a star and a thin dish", () => {
  const r = menuCheck(seen(), P);
  assert.deepEqual(r.chose, {
    rows: [
      { dishId: "veg-thali", plates: 30, kind: "star", keptPerPlate: 4200, score: null, ratings: 0, say: "keep" },
      { dishId: "paneer-roll", plates: 5, kind: "too_few", keptPerPlate: 4000, score: null, ratings: 0, say: "wait" },
    ],
    badLines: 0,
  });
});

test("an old line is left out", () => {
  const old = line("paneer-roll", 40, 9000, "2026-11-11T11:00:00+05:30"); // 29 days before now
  assert.deepEqual(menuCheck(seen({ lines: [...seen().lines, old] }), P), menuCheck(seen(), P));
});

test("ratings give a score", () => {
  const rate = (orderId: string) => ({ orderId, kitchenId: "k1", ratedAt: "2026-12-06T13:00:00+05:30", foodScore: 5, comment: null, dishIds: ["veg-thali"] });
  const row = menuCheck(seen({ ratings: [rate("o1"), rate("o2")] }), P).chose.rows[0];
  assert.equal(row.score, 5);
  assert.equal(row.ratings, 2);
});

test("a workhorse with a good score gets a price to try, only as a suggestion", () => {
  const lines = [line("veg-thali", 30, 12000), line("paneer-roll", 30, 9000)];
  const rate = (orderId: string) => ({ orderId, kitchenId: "k1", ratedAt: "2026-12-06T13:00:00+05:30", foodScore: 5, comment: null, dishIds: ["veg-thali", "paneer-roll"] });
  const r = menuCheck(seen({ lines, ratings: [rate("o1")] }), P).chose.rows;
  assert.deepEqual(r[1], { dishId: "paneer-roll", plates: 30, kind: "workhorse", keptPerPlate: 4000, score: 5, ratings: 1, say: "try_price", tryPricePaise: 9500 });
  assert.equal(r[0].kind, "star");
  assert.equal("tryPricePaise" in r[0], false);
});

test("bad lines are counted, not added", () => {
  assert.equal(menuCheck(seen({ lines: [...seen().lines, line("veg-thali", 0, 12000)] }), P).chose.badLines, 1);
});

test("same input, same answer, with its version", () => {
  const a = menuCheck(seen(), P), b = menuCheck(seen(), P);
  assert.deepEqual(a, b);
  assert.equal(a.ruleVersion, "menu_check@0");
});
