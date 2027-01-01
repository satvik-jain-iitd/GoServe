// 5-S05: cook waves that respect the hold time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cookWavesOf, type CookDemand } from "./cookWaves";
import type { CookCard } from "./cookCard";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const slot = (from: string, to: string, portions: number): CookDemand => ({ from: at(from), to: at(to), portions });

const dal: CookCard = { dishId: "d-dal", dishName: "Dal Tadka", mode: "batch", portionsPerBatch: 20, smallestBatch: 10, cookMin: 40, holdMin: 120 };
const raita: CookCard = { ...dal, dishId: "d-raita", dishName: "Boondi Raita", holdMin: 300 };
const roti: CookCard = { dishId: "d-roti", dishName: "Roti", mode: "to_order", portionsPerBatch: null, smallestBatch: null, cookMin: null, holdMin: null };

// Given out of order on purpose: the waves sort a copy.
const lunch = [slot("13:00", "13:30", 16), slot("12:00", "12:30", 12), slot("12:30", "13:00", 20), slot("13:30", "14:00", 8), slot("14:00", "14:30", 4)];

test("Dal Tadka, hold 120: two waves, 48 then 12", () => {
  const w = cookWavesOf(lunch, dal, 10);
  assert.deepEqual(w.map((x) => [x.readyBy, x.forecast]), [[at("11:50"), 48], [at("13:20"), 12]]);
  assert.deepEqual([w[0].from, w[0].to, w[1].from, w[1].to], [at("12:00"), at("13:30"), at("13:30"), at("14:30")]);
  assert.equal(lunch[0].from, at("13:00"), "the input is not sorted in place");
});

test("Boondi Raita, hold 300: one wave of 60", () => {
  assert.deepEqual(cookWavesOf(lunch, raita, 10).map((x) => [x.readyBy, x.forecast]), [[at("11:50"), 60]]);
});

test("a first slot of 0 starts nothing", () => {
  const w = cookWavesOf([slot("12:00", "12:30", 0), slot("12:30", "13:00", 20)], dal, 10);
  assert.deepEqual(w.map((x) => [x.readyBy, x.forecast, x.from]), [[at("12:20"), 20, at("12:30")]]);
});

test("the hold edge: a slot that ends at 13:50 joins, one that ends at 14:00 does not", () => {
  const w = cookWavesOf([slot("12:00", "12:30", 5), slot("13:20", "13:50", 3), slot("13:30", "14:00", 2)], dal, 10);
  assert.deepEqual(w.map((x) => [x.readyBy, x.forecast]), [[at("11:50"), 8], [at("13:20"), 2]]);
});

test("a to order card gives no waves", () => {
  assert.deepEqual(cookWavesOf(lunch, roti, 10), []);
});

test("a card with problems gives no waves and does not throw", () => {
  assert.deepEqual(cookWavesOf(lunch, { ...dal, cookMin: null }, 10), []);
});

test("startBy uses the cook time", () => {
  assert.equal(cookWavesOf(lunch, dal, 10)[0].startBy, at("11:10"));
});
