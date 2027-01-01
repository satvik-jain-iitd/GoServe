import { test } from "node:test";
import assert from "node:assert/strict";
import { orderRow, type OrderRowInput } from "./orderRow";

const t = (hm: string) => `2026-12-11T${hm}:00+05:30`;
const input = (o: Partial<OrderRowInput> = {}): OrderRowInput => ({
  orderId: "o1", kitchenId: "k1", status: "delivered", promisedAt: t("13:45"), itemCount: 3, billPaise: 36000, synthetic: false, shown: null,
  times: { placed: t("13:00"), delivered: t("13:41") }, ...o,
});

test("one clean row: ids, promised and total minutes, kept, items and bill", () => {
  const r = orderRow(input());
  assert.equal(r.orderId, "o1");
  assert.equal(r.kitchenId, "k1");
  assert.equal(r.promisedMin, 45);
  assert.equal(r.totalMin, 41);
  assert.equal(r.keptPromise, true);
  assert.equal(r.itemCount, 3);
  assert.equal(r.billPaise, 36000);
});

test("delivered at 13:50 against 13:45 is not kept and 5 minutes late", () => {
  const r = orderRow(input({ times: { placed: t("13:00"), delivered: t("13:50") } }));
  assert.equal(r.keptPromise, false);
  assert.equal(r.lateMin, 5);
});

test("the first and the last shown minutes come from the shown summary; none gives null", () => {
  const r = orderRow(input({ shown: { first: { low: 30, at: t("13:00") }, last: { low: 9, at: t("13:30") }, count: 4 } }));
  assert.equal(r.firstShownMin, 30);
  assert.equal(r.lastShownMin, 9);
  assert.equal(orderRow(input()).firstShownMin, null);
  assert.equal(orderRow(input()).lastShownMin, null);
});

test("no person in the row: no name, phone, address or drop point, by value or by key", () => {
  const person = { name: "Asha Devi", phone: "9800000010", address: "12 Boring Road", lat: 25.61, lng: 85.12, note: "ring twice" };
  const r = orderRow({ ...input(), ...person } as OrderRowInput);
  const walk = (v: unknown, keys: string[], vals: unknown[]) => {
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { keys.push(k); walk(x, keys, vals); }
    else vals.push(v);
  };
  const keys: string[] = [], vals: unknown[] = [];
  walk(r, keys, vals);
  for (const p of Object.values(person)) assert.ok(!vals.includes(p), String(p));
  for (const k of keys) assert.doesNotMatch(k, /^(name|phone|address|lat|lng|note)$/i, k);
});

test("a cancelled order at a synthetic kitchen: status cancelled, kept null, synthetic true", () => {
  const r = orderRow(input({ status: "cancelled", synthetic: true, times: { placed: t("13:00") } }));
  assert.equal(r.status, "cancelled");
  assert.equal(r.keptPromise, null);
  assert.equal(r.synthetic, true);
});
