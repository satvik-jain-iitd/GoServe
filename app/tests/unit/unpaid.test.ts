// #2077 (owner, 2 Jan 2027): an online order that is not paid was never placed.
import { describe, expect, it } from "vitest";
import { capsuleOrder } from "../../src/lib/capsule";
import { inHistory, unpaidOnline } from "../../src/lib/unpaid";

const o = (id: string, status: string, more: object = {}) => ({ id, status, created_at: "2027-01-02T09:00:00Z", updated_at: "2027-01-02T09:00:00Z", payment_method: "online", paid_at: null, ...more });

describe("an online order that is not paid", () => {
  it("is unpaid only when it is online with no paid_at", () => {
    expect([unpaidOnline(o("a", "placed")), unpaidOnline(o("a", "placed", { paid_at: "x" })), unpaidOnline(o("a", "placed", { payment_method: "cod" }))]).toEqual([true, false, false]);
  });
  it("has no bar on the menu", () => { expect(capsuleOrder([o("a", "placed")], new Set())).toBeNull(); });
  it("leaves the bar to an older order that is cooking", () => {
    expect(capsuleOrder([o("new", "placed"), o("old", "preparing", { paid_at: "x", created_at: "2027-01-02T08:00:00Z" })], new Set())?.id).toBe("old");
  });
  it("keeps its bar while the payment is being checked", () => { expect(capsuleOrder([o("a", "placed")], new Set(), Date.now(), () => true)?.id).toBe("a"); });
  it("is not in History, unless money came for it", () => {
    const list = [o("never", "cancelled"), o("open", "placed"), o("late", "cancelled", { money: true }), o("cash", "cancelled", { payment_method: "cod" }), o("paid", "delivered", { paid_at: "x" })];
    expect(inHistory(list).map((x) => x.id)).toEqual(["late", "cash", "paid"]);
  });
});
