// Stage 7 (CR-0124 to 0137, 0153): the words and the sums of the admin app.
import { describe, expect, it } from "vitest";
import type { KitchenRow, RiderListRow } from "../../src/lib/admin";
import { alarmTitle, cancelNext, checks, endedLines, indiaDay, kitchenHead, kitchenState, moneyLine, needWords, readKeys, report, riderDoes, rowEnd, showNumber, story, upiLink, upiOk, verdict, type AdminOne, type AdminRow, type Working } from "../../src/lib/adminDay";
import { formatRupees } from "../../src/lib/money";

const NOW = Date.parse("2026-10-27T09:00:00+05:30"), ago = (m: number) => NOW - m * 60_000;
const one = (o: Partial<AdminOne> = {}): AdminOne => ({ id: "7c3e0000-1111-4222-8333-444444444444", status: "preparing", items: [], bill: null, total_paise: 38000, at: ago(14), address: null, landmark: null, note: null, name: "Meera Nair", phone: null, pay: "cash", paid_by: null, paid_at: null, money_due_reason: null, money_due_note: null, cancelled_by: null, cancel_reason: null, cancel_code: null, cancelled_at: null, refuse_code: null, refuse_note: null, kitchen: { id: "k", name: "K", phone: null }, rider: null, alarm: null, food: null, rider_stars: null, said: {}, asks: { stars: false, money: false }, back: null, steps: {}, ...o });
const row = (o: Partial<AdminRow> = {}): AdminRow => ({ id: "o", kitchen_id: "k", kitchen: "K", name: "Dev", status: "placed", total_paise: 100, at: ago(7), end: null, rider_id: null, refused: false, ...o });
const kit = (o: Partial<KitchenRow> = {}): KitchenRow => ({ id: "k", name: "K", address: null, phone: null, pin_codes: [], open: true, active: true, opens_at: "08:00:00", closes_at: "23:00:00", ...o }) as KitchenRow;

describe("what needs him", () => {
  it("each kind says what happened, to whom, and how much", () => {
    const o = { order: "7c3f0000", name: "Asha Verma", kitchen: "K" };
    expect(needWords({ kind: "alarm", alarm: "not_accepted", mins: 7, ...o })).toEqual({ sign: "clock", title: "Not accepted for 7 min", sub: "Asha Verma · K" });
    expect(needWords({ kind: "alarm", alarm: "no_rider", mins: 9, ...o, name: null }).sub).toBe("No. 7c3f · K");
    expect(needWords({ kind: "stars", stars: 1, about: "rider", reason: null, dish: null, ...o }).title).toBe("1 star for the rider");
    expect(needWords({ kind: "stars", stars: 2, about: "food", reason: "cold", dish: "Rajma chawal", ...o })).toMatchObject({ title: "2 stars: Came cold", sub: "Asha · Rajma chawal" });
    expect(needWords({ kind: "money", reason: "other", note: "Went to the bank", paise: 125500, ...o }).sub).toBe("Asha · Went to the bank · ₹1,255");
    expect(needWords({ kind: "stopped", at: "2026-10-27T09:02:00+05:30" }).sub).toMatch(/^Since 9:02 am/);
  });
  it("an alarm nobody taught us still says something", () => expect(alarmTitle("new_kind", null)).toBe("Needs a look"));
});
describe("a row of the list", () => {
  it("a live order shows its minutes, a finished one its time, a refused one says so", () => {
    expect(rowEnd(row(), NOW)).toEqual(["New", "7 min", false]);
    expect(rowEnd(row({ status: "delivered", end: ago(60) }), NOW)).toEqual(["Delivered", "8:00 am", false]);
    expect(rowEnd(row({ status: "cancelled", refused: true, end: ago(60) }), NOW)).toEqual(["Not delivered", "8:00 am", true]);
  });
});
describe("one order", () => {
  it("the bill's last line follows the money", () => {
    expect(moneyLine(one())).toEqual(["Cash at the door", 38000]);
    expect(moneyLine(one({ paid_at: 1 }))).toEqual(["Paid online", 38000]);
    expect(moneyLine(one({ status: "delivered", paid_by: "upi_door" }))[0]).toBe("UPI collected");
    expect(moneyLine(one({ status: "delivered" }))[0]).toBe("Not collected");
    expect(moneyLine(one({ status: "cancelled" }))).toEqual(["Nothing to pay", 0]);
    expect(moneyLine(one({ status: "cancelled", refuse_code: "nobody" }))[0]).toBe("Not collected");
    expect(moneyLine(one({ status: "delivered", back: { state: "due", paise: 38000, by_hand: false, at: 1, error: null } }))[0]).toBe("On its way back");
    expect(moneyLine(one({ status: "delivered", back: { state: "done", paise: 38000, by_hand: true, at: 1, error: null } }))[0]).toBe("Paid back");
  });
  it("before he cancels he reads what happens with the money", () => {
    expect(cancelNext(one())).toBe("Meera and the kitchen are told now. No money was taken.");
    expect(cancelNext(one({ paid_at: 1 }))).toContain("₹380 goes back the way it was paid.");
  });
  it("who ended it, and why", () => {
    expect(endedLines(one({ status: "cancelled", cancelled_by: "admin", cancel_code: "cannot_cook", cancel_reason: "The kitchen could not cook it.", cancelled_at: ago(1) }))).toEqual(["You cancelled it at 8:59 am", "The kitchen could not cook it. Meera was told at once."]);
    expect(endedLines(one({ status: "cancelled", cancelled_by: "customer", said: { cancel: { reasons: ["too_long"], words: null, photos: [], dishes: [] } } }))[1]).toBe("It takes too long.");
    expect(endedLines(one({ status: "cancelled", cancelled_by: "customer" }))[1]).toBe("No reason given.");
    expect(endedLines(one({ status: "cancelled", cancelled_by: "kitchen", cancel_reason: "Gas is out" }))).toEqual(["The kitchen cancelled it", "Gas is out. Meera was told at once."]);
  });
  it("the story: what was, what runs, what will come; a cancelled one stops where it stopped", () => {
    const s = story(one({ steps: { accepted: ago(13), preparing: ago(13) } }), NOW);
    expect(s.map((x) => [x.word, x.look])).toEqual([["Placed", ""], ["Accepted", ""], ["Cooking", "now"], ["Ready", "no"], ["On the way", "no"], ["Delivered", "no"]]);
    expect(s[2].at).toBe("14 min");
    expect(story(one({ status: "cancelled", steps: { accepted: ago(13) } }), NOW).map((x) => x.word)).toEqual(["Placed", "Accepted"]);
    expect(story(one({ status: "delivered", steps: { delivered: ago(2) } }), NOW).at(-1)).toEqual({ word: "Delivered", at: "8:58 am", look: "" });
  });
});
describe("money back by his own UPI app", () => {
  it("takes a UPI ID and nothing else", () => { for (const t of ["kavya@upi", "98765.43210@ok-bank", "a_b-c@ybl"]) expect(upiOk(t), t).toBe(true); for (const t of ["", "kavya", "kavya@", "@upi", "a b@upi", "kavya@upi&am=1"]) expect(upiOk(t), t).toBe(false); });
  it("the link carries the amount and the order, and no space becomes a plus", () => { const u = new URL(upiLink(" kavya@upi ", "Kavya Rao", 38000, "7c35")); expect(Object.fromEntries(u.searchParams)).toEqual({ pa: "kavya@upi", pn: "Kavya Rao", am: "380.00", cu: "INR", tn: "GoServe 7c35" }); expect(u.href).not.toContain("+"); });
});
describe("the city", () => {
  it("a kitchen is open, busy, closed or off, with one line", () => {
    expect(kitchenState(kit(), 2, NOW)).toEqual({ state: "open", word: "Open", line: "2 live orders" });
    expect(kitchenState(kit({ busy_until: new Date(NOW + 40 * 60_000).toISOString() }), 1, NOW)).toMatchObject({ state: "busy", line: "15 min more till 9:40" });
    expect(kitchenState(kit({ busy_until: new Date(NOW - 1).toISOString() }), 0, NOW)).toMatchObject({ state: "open", line: "No live order" });
    expect(kitchenState(kit({ opens_at: "11:00:00" }), 0, NOW)).toMatchObject({ state: "closed", line: "Opens at 11:00 am" });
    expect(kitchenState(kit({ open: false }), 0, NOW).line).toBe("Closed by its staff");
    expect(kitchenState(kit({ open: false }), 1, NOW).line).toBe("1 live order");
    expect(kitchenState(kit({ active: false }), 3, NOW).state).toBe("off");
  });
  it("a kitchen that cooks past midnight is open at 1 am and closed at noon", () => {
    const k = kit({ opens_at: "18:00:00", closes_at: "02:00:00" });
    expect(kitchenState(k, 0, Date.parse("2026-10-27T01:00:00+05:30")).state).toBe("open");
    expect(kitchenState(k, 0, Date.parse("2026-10-27T12:00:00+05:30")).state).toBe("closed");
  });
  it("the line under its name", () => { expect(kitchenHead(kit(), "open")).toBe("Open till 11:00 pm"); expect(kitchenHead(kit({ opens_at: null, closes_at: null }), "closed")).toBe("Closed now"); });
  it("what a rider does now", () => {
    const r = { user_id: "r1", name: "Rahul", phone: "9876500000", online: true } as RiderListRow;
    expect(riderDoes(r, [row({ rider_id: "r1", status: "ready" }), row({ rider_id: "r1", status: "out_for_delivery" })])).toBe("On the way to Dev");
    expect(riderDoes(r, [row({ rider_id: "r1", status: "ready" })])).toBe("Picks up at K");
    expect(riderDoes(r, [])).toBe("Waiting for a delivery");
    expect(riderDoes({ ...r, online: false }, [])).toBe("98765 00000");
  });
  it("a number is shown as five and five, whatever stands before it", () => { expect(showNumber("+919876500000")).toBe("98765 00000"); expect(showNumber(null)).toBe(""); });
});
describe("is everything working?", () => {
  const K = { id: "k", name: "Green Park Kitchen", phone: "9", open: true, phones: 1, seen: ago(1), beats: true }, W: Working = { stopped_at: null, wrong: [], reach_s: 2, kitchens: [K] }, KEYS = { sms: true, code: false, online: true };
  it("all is well", () => { const l = checks(W, KEYS, NOW); expect(l.map((x) => x.state)).toEqual(["ok", "ok", "ok", "ok", "ok"]); expect(verdict(l)).toMatchObject({ n: 0, title: "Everything works" }); });
  it("what waits for an account is not a fault", () => { const l = checks(W, { sms: false, code: true, online: false }, NOW); expect(l.slice(-2).map((x) => [x.state, x.line])).toEqual([["later", "The test code is used"], ["later", "Needs Razorpay's keys"]]); expect(verdict(l).n).toBe(0); });
  it("a kitchen whose phone cannot ring needs a call: no alerts on, or no sign for three minutes while it is open", () => {
    expect(verdict(checks({ ...W, kitchens: [{ ...K, phones: 0 }] }, null, NOW))).toMatchObject({ bad: false, n: 1, title: "One thing needs you" });
    expect(checks({ ...W, kitchens: [{ ...K, seen: ago(4) }] }, null, NOW).at(-1)).toMatchObject({ state: "look", phone: "9" });
    expect(checks({ ...W, kitchens: [{ ...K, seen: ago(400), open: false }] }, null, NOW).at(-1)!.state).toBe("ok");
    expect(verdict(checks({ ...W, wrong: ["alerts"], kitchens: [K, { ...K, name: "B" }] }, null, NOW)).title).toBe("2 things need you");
  });
  it("orders that cannot come in, and a server that does not answer, are the red ones", () => {
    expect(verdict(checks({ ...W, stopped_at: ago(3) }, null, NOW))).toMatchObject({ bad: true, title: "Orders cannot come in" });
    expect(verdict(checks(null, null, NOW))).toMatchObject({ bad: true, title: "The app cannot be reached" });
  });
  it("the details to send hold the checks and no key", () => { const t = report(checks({ ...W, stopped_at: ago(3) }, null, NOW), NOW); expect(t.split("\n")[0]).toBe("GoServe, Tuesday, 27 Oct, 9:00 am"); expect(t).toContain("STOPPED: Placing an order. No answer for 3 minutes"); });
  it("the keys are read with the admin's own sign in, and no answer is no answer", async () => {
    const asked: [string, RequestInit][] = [], ok = (async (u: string, i: RequestInit) => { asked.push([u, i]); return new Response(JSON.stringify({ ok: true, sms: true, code: false, online: "yes" })); }) as unknown as typeof fetch;
    expect(await readKeys("https://x.test", "pk", "tok", ok)).toEqual({ sms: true, code: false, online: false });
    expect([asked[0][0], (asked[0][1].headers as Record<string, string>).authorization]).toEqual(["https://x.test/functions/v1/staff/ready", "Bearer tok"]);
    expect(await readKeys("https://x.test", "pk", "tok", (async () => { throw new Error("x"); }) as unknown as typeof fetch)).toBeNull();
  });
});
describe("small things", () => {
  it("the day is India's day, also after midnight UTC minus", () => { expect(indiaDay(0, Date.parse("2026-10-26T19:00:00Z"))).toBe("2026-10-27"); expect(indiaDay(1, NOW)).toBe("2026-10-26"); });
  it("an amount over a thousand has its comma, the Indian way", () => { expect([500, 184000, 18400000, 18450].map(formatRupees)).toEqual(["₹5", "₹1,840", "₹1,84,000", "₹184.50"]); });
});
