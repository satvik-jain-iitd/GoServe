// Story 1895 (board G2): the live order shows as a glass capsule on the menu. This file tests the words and the choice of order; the picture is in e2e/order-capsule.spec.ts.
import { describe, expect, it } from "vitest";
import { capsuleOrder, capsuleView, DECLINED_SEEN_KEY, declinedSeen, markDeclinedSeen } from "../../src/lib/capsule";

const time = (min: number) => ({ kind: "time" as const, min, line: "On time" });
const working = { kind: "working" as const };
const o = (id: string, status: string, extra: Record<string, unknown> = {}) => ({ id, status, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:05:00Z", ...extra });

describe("capsuleView: six states, line one bold, line two small", () => {
  it("placed, cooking, ready, on the way say their words and the minutes", () => {
    expect(capsuleView("placed", time(25), false, null)).toMatchObject({ state: "placed", head: "Order placed", sub: "25 min" });
    for (const s of ["accepted", "preparing"]) expect(capsuleView(s, time(20), false, null)).toMatchObject({ state: "cooking", head: "Cooking now", sub: "20 min" });
    expect(capsuleView("ready", time(12), false, null)).toMatchObject({ state: "ready", head: "Food is ready", sub: "12 min" });
    expect(capsuleView("out_for_delivery", time(8), false, null)).toMatchObject({ state: "way", head: "On the way", sub: "8 min" });
  });
  it("at the door names the rider; with no name it says Your rider", () => {
    expect(capsuleView("out_for_delivery", time(2), true, "Ravi")).toMatchObject({ state: "door", head: "At your door", sub: "Ravi is outside" });
    expect(capsuleView("out_for_delivery", time(2), true, null).sub).toBe("Your rider is outside");
  });
  it("no answer from the server says Working out the time, never a made-up number", () => {
    expect(capsuleView("preparing", working, false, null).sub).toBe("Working out the time");
  });
  it("a declined order says Order not taken and Tap to see why", () => {
    expect(capsuleView("cancelled", working, false, null, true)).toMatchObject({ state: "declined", head: "Order not taken", sub: "Tap to see why" });
  });
  it("the words carry no clock and no km (rules 30 and 32)", () => {
    for (const v of [capsuleView("placed", time(25), false, null), capsuleView("out_for_delivery", time(8), false, null)]) expect(`${v.head} ${v.sub}`).not.toMatch(/\d\s?km|\d{1,2}:\d{2}|\b(am|pm)\b/i);
  });
});

describe("capsuleOrder: one capsule, the newest open order, a declined one until it is opened", () => {
  const now = Date.parse("2026-12-02T10:00:00Z");
  it("is the newest open order", () => {
    const list = [o("a", "preparing", { created_at: "2026-12-01T09:00:00Z" }), o("b", "placed", { created_at: "2026-12-01T11:00:00Z" })];
    expect(capsuleOrder(list as never, new Set(), now)?.id).toBe("b");
  });
  it("is none when the last order is delivered or cancelled by the customer", () => {
    expect(capsuleOrder([o("a", "delivered")] as never, new Set(), now)).toBeNull();
    expect(capsuleOrder([o("a", "cancelled", { cancelled_by: "customer" })] as never, new Set(), now)).toBeNull();
  });
  it("is a declined order until the customer has opened it once", () => {
    const d = o("d", "cancelled", { cancelled_by: "kitchen", cancel_reason: "Out of dal" });
    expect(capsuleOrder([d] as never, new Set(), now)?.id).toBe("d");
    expect(capsuleOrder([d] as never, new Set(["d"]), now)).toBeNull();
  });
  it("a declined order older than 24 hours is gone", () => {
    const old = o("d", "cancelled", { cancelled_by: "admin", updated_at: "2026-12-01T09:00:00Z" });
    expect(capsuleOrder([old] as never, new Set(), now)).toBeNull();
    const fresh = o("f", "cancelled", { cancelled_by: "admin", updated_at: "2026-12-01T11:00:00Z" });
    expect(capsuleOrder([fresh] as never, new Set(), now)?.id).toBe("f");
  });
  it("story 1935: after the newest declined order is seen, an older unseen one never takes its place", () => {
    const older = o("older", "cancelled", { cancelled_by: "admin", created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-02T08:00:00Z" });
    const newest = o("newest", "cancelled", { cancelled_by: "admin", created_at: "2026-12-01T09:00:00Z", updated_at: "2026-12-02T09:00:00Z" });
    expect(capsuleOrder([older, newest] as never, new Set(), now)?.id).toBe("newest");
    expect(capsuleOrder([older, newest] as never, new Set(["newest"]), now)).toBeNull();
  });
  it("story 1935: an older declined order is never shown once a newer order exists", () => {
    const d = o("d", "cancelled", { cancelled_by: "admin", created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-02T08:00:00Z" });
    const later = o("later", "delivered", { created_at: "2026-12-01T09:00:00Z" });
    expect(capsuleOrder([d, later] as never, new Set(), now)).toBeNull();
    const byCustomer = o("c", "cancelled", { cancelled_by: "customer", created_at: "2026-12-01T09:00:00Z" });
    expect(capsuleOrder([d, byCustomer] as never, new Set(), now)).toBeNull();
  });
  it("an open order wins over a declined one", () => {
    const d = o("d", "cancelled", { cancelled_by: "kitchen" });
    expect(capsuleOrder([d, o("a", "ready")] as never, new Set(), now)?.id).toBe("a");
  });
});

describe("declined seen: remembered on this phone", () => {
  it("marks an order seen once and reads it back", () => {
    const store = new Map<string, string>();
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(declinedSeen(ls).has("x")).toBe(false);
    markDeclinedSeen("x", ls); markDeclinedSeen("x", ls);
    expect([...declinedSeen(ls)]).toEqual(["x"]);
    expect(store.has(DECLINED_SEEN_KEY)).toBe(true);
  });
  it("a broken store reads as nothing seen and never throws", () => {
    const bad = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(declinedSeen(bad).size).toBe(0);
    expect(() => markDeclinedSeen("x", bad)).not.toThrow();
  });
});
