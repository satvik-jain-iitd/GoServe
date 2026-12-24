import { beforeEach, describe, expect, it } from "vitest";
import { orderAnswered, orderKey } from "../../src/lib/orderKey";
import { letterPlace } from "../../src/lib/founderLetter";
import { inTime } from "../../src/lib/inTime";
const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const T = 1_000_000;

describe("the key of an order that is being placed", () => {
  beforeEach(() => orderAnswered(store()));
  it("is the same after a lost answer, also when the app was closed in between; other dishes or another door get their own", () => {
    const s = store(), k = orderKey("a", T, s);
    expect(orderKey("a", T + 60_000, s)).toBe(k);
    expect(orderKey("b", T, s)).not.toBe(k);
  });
  it("ends with the answer, and after half an hour", () => {
    const s = store(), k = orderKey("a", T, s);
    expect(orderKey("a", T + 31 * 60_000, s)).not.toBe(k);
    const k2 = orderKey("c", T, s); orderAnswered(s); expect(orderKey("c", T, s)).not.toBe(k2);
  });
  it("works where storage is blocked, for as long as the page lives", () => {
    const no = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); }, removeItem: () => { throw new Error("x"); } };
    expect(orderKey("a", T, no)).toBe(orderKey("a", T + 1, no));
  });
});
describe("the place the letter names", () => {
  it("is a place, never a house number and never the words of an empty map card", () => {
    expect([letterPlace("Kalkaji Extension, New Delhi, Delhi", "110019"), letterPlace("H-12, Kalkaji Extension, New Delhi", "110019"), letterPlace("Sector 14, Gurugram", "122001"), letterPlace("Flat 9, Rampur", null), letterPlace("", "110099"), letterPlace("", null)])
      .toEqual(["Kalkaji Extension", "Kalkaji Extension", "Sector 14", "Rampur", "110099", "your area"]);
  });
});
it("a service that hangs never holds a screen", async () => { expect(await inTime(new Promise(() => undefined), 5, "late")).toBe("late"); expect(await inTime(Promise.resolve(1), 50, "late")).toBe(1); await expect(inTime(Promise.reject(new Error("no")), 50, 0)).rejects.toThrow("no"); });
