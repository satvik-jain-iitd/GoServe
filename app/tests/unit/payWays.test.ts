// CR-0076: the ways to pay. What the sheet shows, in which order, and which way the bill has chosen.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { chosen, fetchWays, groups, isOnline, lastWay, seenWays, usedWay, WAY, waysOn, type Way, type Ways } from "../../src/lib/payWays";

const ALL: Ways = { door: ["cash", "upi_door"], online: ["upi", "card"] }, DOOR: Ways = { door: ["cash", "upi_door"], online: [] };
const rpc = (data: unknown, error: unknown = null) => ({ rpc: async () => ({ data, error }) }) as never;
beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal("window", { localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }); });

describe("the sheet", () => {
  it("shows the last used way first and never twice", () => {
    expect(groups(ALL, "phonepe")).toEqual([{ title: "Last used", ways: ["phonepe"] }, { title: "Pay now with UPI", ways: ["google_pay", "paytm", "upi"] }, { title: "Pay now, other ways", ways: ["card", "wallet", "netbanking"] }, { title: "Pay at the door", ways: ["cash", "upi_door"] }]);
    expect(groups(ALL, null)[0]).toEqual({ title: "Pay now with UPI", ways: ["phonepe", "google_pay", "paytm", "upi"] });
    expect(groups(ALL, "cash")[0]).toEqual({ title: "Last used", ways: ["cash"] });
  });
  it("shows only what is on: with paying now off, the two ways at the door alone", () => {
    expect(groups(DOOR, "phonepe")).toEqual([{ title: "Pay at the door", ways: ["cash", "upi_door"] }]);
    expect(groups(DOOR, "upi_door")).toEqual([{ title: "Pay at the door", ways: ["cash", "upi_door"] }]);
    expect(waysOn({ door: ["cash"], online: ["card"] })).toEqual(["card", "wallet", "netbanking", "cash"]);
  });
});

describe("the way the bill shows", () => {
  it("first order: cash at the door; after that the last used way; a tap goes before both", () => {
    expect([chosen(ALL, null, null), chosen(ALL, null, "paytm"), chosen(ALL, "card", "paytm")]).toEqual(["cash", "paytm", "card"]);
  });
  it("never shows a way that is off", () => {
    expect([chosen(DOOR, "phonepe", "card"), chosen({ door: ["upi_door"], online: [] }, null, "cash"), chosen({ door: [], online: ["upi"] }, null, null), chosen({ door: [], online: [] }, null, "cash"), chosen(null, "cash", "cash")]).toEqual(["cash", "upi_door", "phonepe", null, null]);
  });
  it("every way has its words, and only the two at the door are not online", () => {
    expect(Object.values(WAY).every((w) => w.row && w.line && w.kind)).toBe(true);
    expect((Object.keys(WAY) as Way[]).filter((w) => !isOnline(w))).toEqual(["cash", "upi_door"]);
  });
});

describe("what the phone keeps", () => {
  it("the last used way, and nothing it does not know", () => {
    expect(lastWay()).toBeNull(); usedWay("google_pay"); expect(lastWay()).toBe("google_pay");
    window.localStorage.setItem("gs_pay_last", "cheque"); expect(lastWay()).toBeNull();
  });
  it("the ways it was told last; a failed read changes nothing", async () => {
    expect(await fetchWays(rpc({ ok: true, door: ["upi_door", "cash", "x"], online: ["upi"] }))).toEqual({ door: ["cash", "upi_door"], online: ["upi"] });
    expect(await fetchWays(rpc(null, { message: "down" }))).toBeNull();
    expect(await fetchWays(rpc({ door: "cash" }))).toBeNull();
    expect(await fetchWays({ rpc: async () => { throw new Error("offline"); } } as never)).toBeNull();
    expect(seenWays()).toEqual({ door: ["cash", "upi_door"], online: ["upi"] });
    window.localStorage.setItem("gs_pay_ways", "{not json"); expect(seenWays()).toBeNull();
  });
});
