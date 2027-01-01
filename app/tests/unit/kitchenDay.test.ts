import { describe, expect, it } from "vitest";
import { customerReads, dayState, firstOut, leftOf, no4, riderCalled, riderWords, waitingMin } from "../../src/lib/kitchenDay";
import { reasonOf } from "../../src/lib/orderEnd";

const NOW = Date.parse("2026-12-25T12:00:00Z"), at = (min: number) => new Date(NOW + min * 60_000).toISOString();
describe("the times on a slip (CR-0105, 0109)", () => {
  it("says how long an order waits; one paid in the app waits from the payment on", () => {
    expect(waitingMin({ created_at: at(-6) }, NOW)).toBe(6);
    expect(waitingMin({ created_at: at(-9), paid_at: at(-2) }, NOW)).toBe(2);
    expect(waitingMin({ created_at: at(1) }, NOW)).toBe(0);   // a phone whose clock runs behind
  });
  it("counts down to the promise, says Now in its last minute, then how late", () => {
    expect(leftOf({ created_at: at(-20), accepted_at: at(-10), ready_by: at(10) }, NOW)).toEqual({ words: "10 min left", late: false, part: 0.5 });
    expect(leftOf({ created_at: at(-20), accepted_at: at(-10), ready_by: at(0.4) }, NOW)?.words).toBe("1 min left");
    expect(leftOf({ created_at: at(-20), accepted_at: at(-10), ready_by: at(-0.5) }, NOW)).toEqual({ words: "Now", late: false, part: 1 });
    expect(leftOf({ created_at: at(-20), accepted_at: at(-10), ready_by: at(-3.2) }, NOW)).toEqual({ words: "3 min late", late: true, part: 1 });
    expect(leftOf({ created_at: at(-20) }, NOW)).toBeNull();
  });
  it("puts what must go out first on top", () => { expect(firstOut([{ created_at: at(-9), ready_by: at(9) }, { created_at: at(-5), ready_by: at(4) }]).map((o) => o.ready_by)).toEqual([at(4), at(9)]); });
  it("uses four signs for the number", () => { expect(no4("7c41e9a2-1111")).toBe("7c41"); });
});
describe("where the rider is", () => {
  const k = { lat: 28.57, lng: 77.21 }, seen = (lat: number, ago = 0) => ({ lat, lng: 77.21, updated_at: at(-ago) });
  it("minutes, here, or only that he comes", () => {
    expect(riderWords("Rahul", seen(28.5781), k, NOW)).toBe("Rahul is 3 min away");
    expect(riderWords("Rahul", seen(28.5702), k, NOW)).toBe("Rahul is here");
    expect(riderWords("Rahul", seen(28.5702, 11), k, NOW)).toBe("Rahul is coming");   // an old place says nothing
    expect(riderWords("Rahul", undefined, k, NOW)).toBe("Rahul is coming");
    expect(riderWords("Rahul", seen(28.57), { lat: null, lng: null }, NOW)).toBe("Rahul is coming");
  });
});
describe("what the cook calls the rider", () => { it("his first name; never an id", () => { const r = [{ user_id: "a", name: "Rahul Sharma" }, { user_id: "b", name: " " }]; expect(riderCalled(r, "a")).toBe("Rahul"); expect(riderCalled(r, "b")).toBe("The rider"); expect(riderCalled(r, "zz")).toBe("The rider"); }); });
describe("what the customer reads after a no (CR-0108)", () => {
  it("names the dishes, one or more", () => {
    expect(customerReads("sold_out", [], "")).toBeNull();
    expect(customerReads("sold_out", ["Poha"], "")).toBe("Sorry, Poha is sold out today, so we cannot make this order.");
    expect(customerReads("sold_out", ["Uttapam", "Khichdi", "Poha"], "")).toBe("Sorry, Khichdi, Poha and Uttapam are sold out today, so we cannot make this order.");
    expect(customerReads("sold_out", ["a".repeat(120), "b".repeat(90)], "")).toBe("Sorry, some of these dishes are sold out today, so we cannot make this order.");
  });
  it("wants a few words for something else", () => {
    expect(customerReads("other", [], " no ")).toBeNull();
    expect(customerReads("other", [], "  The oven   broke. ")).toBe("The oven broke.");
    expect(customerReads("other", [], "x".repeat(161))).toBeNull();
  });
});
describe("Open, Busy or Closed (CR-0111)", () => {
  const row = { open: true, busyUntil: null as string | null, opensAt: "08:00", closesAt: "23:00", outside: false };
  it("tells the cook what customers see", () => {
    expect(dayState(row, NOW)).toEqual({ state: "open", title: "The kitchen is open", line: "Customers can order till 11:00 pm." });
    expect(dayState({ ...row, busyUntil: at(60) }, NOW)).toEqual({ state: "busy", title: "The kitchen is busy", line: "Customers see 15 minutes more, for the next hour." });
    expect(dayState({ ...row, busyUntil: at(20) }, NOW).line).toMatch(/^Customers see 15 minutes more, till \d+:\d\d [ap]m\.$/);
    expect(dayState({ ...row, busyUntil: at(-1) }, NOW).state).toBe("open");
    expect(dayState({ ...row, open: false, busyUntil: at(60) }, NOW)).toEqual({ state: "closed", title: "The kitchen is closed", line: "Customers see Closed now. No order comes." });
    expect(dayState({ ...row, outside: true }, NOW).line).toBe("Customers can order from 8:00 am.");
    expect(dayState({ ...row, closesAt: null }, NOW).line).toBe("Customers can order now.");
  });
});
describe("the reasons a cook reads", () => { it("a word of the good list and one of the bad list are not mixed up", () => { expect(reasonOf("packing")[1]).toBe("Better packing"); expect(reasonOf("packing", true)[1]).toBe("Neat packing"); expect(reasonOf("unheard")[1]).toBeTruthy(); }); });
