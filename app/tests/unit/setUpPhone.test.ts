import { afterEach, describe, expect, it, vi } from "vitest";
import { askMeHow, readChoices, wishDish } from "../../src/lib/alertChoices";
import { askSet, leftOver, leftWords, openPart, readSet, ringTest, saidLater, sayLater } from "../../src/lib/setUpPhone";

const rpc = (data: unknown, error: unknown = null) => ({ rpc: vi.fn(async () => ({ data, error })) }) as never;
describe("Set up this phone (CR-0186)", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("reads only the parts of its app, and only what the phone really said", () => {
    expect(readSet("kitchen", "alerts=1,lock=0,battery=0,place=0,bubble=0")).toEqual({ alerts: true, lock: false, battery: false });
    expect(readSet("rider", "place=1, alerts=1,battery=x,bubble=0")).toEqual({ place: true, alerts: true, bubble: false });
    for (const no of [null, "", "unknown", "alerts"]) expect(readSet("kitchen", no)).toBeNull();   // a browser, or an app that does not know the question
  });
  it("the bubble is never counted as missing", () => { expect(leftOver({ battery: false, bubble: false, alerts: true })).toBe(1); });
  it("says how many are left", () => { expect([0, 1, 2, 5].map(leftWords)).toEqual(["Nothing is left.", "One thing is left.", "Two things are left.", "Five things are left."]); });
  it("asks the phone in words both sides know", async () => { const ask = vi.fn(async () => "alerts=1"); expect(await askSet("kitchen", ask)).toEqual({ alerts: true }); await openPart("battery", ask); expect(ask.mock.calls.map((c: unknown[]) => c[0])).toEqual(["setup", "setup:battery"]); });
  it("Later holds for this day only", () => {
    const m = new Map<string, string>(); vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
    expect(saidLater(new Date(2026, 11, 25, 9))).toBe(false); sayLater(new Date(2026, 11, 25, 9));
    expect([saidLater(new Date(2026, 11, 25, 23)), saidLater(new Date(2026, 11, 26, 0))]).toEqual([true, false]);
  });
  it("a ring that was not sent says so", async () => { expect(await ringTest(rpc({ ok: true }))).toBeNull(); expect(await ringTest(rpc({ ok: false, message: "Turn on alerts first." }))).toBe("Turn on alerts first."); expect(await ringTest(rpc(null, { message: "x" }))).toMatch(/^Could not ring/); });
});
describe("what a customer may choose (CR-0174)", () => {
  it("is on until he says no, and null when it cannot be read", async () => { expect(await readChoices(rpc({}))).toEqual({ how: true, dishes: [] }); expect(await readChoices(rpc({ how: false, dishes: ["d"] }))).toEqual({ how: false, dishes: ["d"] }); expect(await readChoices(rpc(null, { message: "x" }))).toBeNull(); });
  it("a refusal keeps the server's words", async () => { expect(await wishDish(rpc({ ok: false, message: "Allow alerts first." }), "d", true)).toBe("Allow alerts first."); expect(await askMeHow(rpc(null, { message: "x" }), false)).toBe("Could not save. Try again."); expect(await askMeHow(rpc({ ok: true }), false)).toBeNull(); });
});
