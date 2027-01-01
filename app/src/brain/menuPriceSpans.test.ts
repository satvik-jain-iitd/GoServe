import { test } from "node:test";
import assert from "node:assert/strict";
import { menuPriceSpansOf } from "./menuPriceSpans";
import type { ChangeLine } from "./changeLine";

const change = (p: Partial<ChangeLine>): ChangeLine => ({ thing: "dish", id: "veg-thali", field: "price_paise", old: 12000, new: 13000, at: "2026-12-01T10:00:00+05:30", role: "admin", ...p });
const from = "2026-11-20T00:00:00+05:30", to = "2026-12-11T00:00:00+05:30";
const ask = (startPrice: number | null) => ({ dishId: "veg-thali", from, to, startPrice });

test("one change makes two spans", () => {
  const c = change({});
  assert.deepEqual(menuPriceSpansOf([c], ask(null)), [
    { from, to: c.at, pricePaise: 12000 },
    { from: c.at, to, pricePaise: 13000 },
  ]);
});

test("no change and a start price is one span", () => {
  assert.deepEqual(menuPriceSpansOf([], ask(12000)), [{ from, to, pricePaise: 12000 }]);
});

test("no change and no start price is null", () => {
  assert.equal(menuPriceSpansOf([], ask(null)), null);
});

test("order does not matter", () => {
  const a = change({ at: "2026-11-25T10:00:00+05:30", old: 12000, new: 12500 });
  const b = change({ at: "2026-12-05T10:00:00+05:30", old: 12500, new: 13000 });
  const spans = menuPriceSpansOf([b, a], ask(null));
  assert.deepEqual(spans, menuPriceSpansOf([a, b], ask(null)));
  assert.deepEqual(spans?.map((s) => s.pricePaise), [12000, 12500, 13000]);
});

test("other dishes and other fields are left out", () => {
  const lines = [change({ id: "d2", new: 99000 }), change({ field: "available", old: true, new: false })];
  assert.deepEqual(menuPriceSpansOf(lines, ask(12000)), [{ from, to, pricePaise: 12000 }]);
});

test("a change before the window sets the start price, as factAt reads it", () => {
  assert.deepEqual(menuPriceSpansOf([change({ at: "2026-11-01T10:00:00+05:30" })], ask(null)), [{ from, to, pricePaise: 13000 }]);
});

test("a change after the window is not a span", () => {
  assert.deepEqual(menuPriceSpansOf([change({ at: "2026-12-20T10:00:00+05:30" })], ask(12000)), [{ from, to, pricePaise: 12000 }]);
});
