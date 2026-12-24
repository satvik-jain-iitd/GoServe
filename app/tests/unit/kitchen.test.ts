// Story #49: the kitchen list and its next-step buttons. Pure data in, pure data out.
import { describe, expect, it } from "vitest";
import { kitchenOrders, mergeOrder, nextStep, shortId, statusLabel, type Order, newTickets, cookingTickets, readyTickets, deliveredToday, outsideHours, staffLabel, dueLine } from "../../src/lib/kitchen";

const o = (id: string, status: string, created_at: string, updated_at = created_at): Order => ({
  id, status, created_at, updated_at, session_id: "s1", address: "Flat 4", total_paise: 100, items: [{ menu_item_id: "d1", name: "Butter Chicken", qty: 1, price_paise: 100 }],
});

describe("nextStep", () => {
  it("S2 the three kitchen taps in order: Accept, Start, Ready", () => {
    expect(nextStep("placed")).toEqual({ to: "accepted", label: "Accept" });
    expect(nextStep("accepted")).toEqual({ to: "preparing", label: "Start" });
    expect(nextStep("preparing")).toEqual({ to: "ready", label: "Ready" });
  });
  it("after Ready the kitchen has no button: the rider takes over", () => {
    for (const s of ["ready", "out_for_delivery", "delivered", "nonsense"]) expect(nextStep(s)).toBeNull();
  });
});

describe("mergeOrder", () => {
  it("S1 adds a new order at the top, newest first", () => {
    const list = mergeOrder([o("a", "placed", "2026-10-14T10:00:00Z")], o("b", "placed", "2026-10-14T10:05:00Z"));
    expect(list.map((x) => x.id)).toEqual(["b", "a"]);
  });
  it("replaces an order with its new status", () => {
    const list = mergeOrder([o("a", "placed", "2026-10-14T10:00:00Z")], o("a", "accepted", "2026-10-14T10:00:00Z", "2026-10-14T10:01:00Z"));
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe("accepted");
  });
  it("ignores an older copy that arrives late (live event after the tap answer)", () => {
    const fresh = o("a", "preparing", "2026-10-14T10:00:00Z", "2026-10-14T10:03:00Z");
    const list = mergeOrder([fresh], o("a", "accepted", "2026-10-14T10:00:00Z", "2026-10-14T10:01:00Z"));
    expect(list[0].status).toBe("preparing");
  });
  it("compares moments, not text: the same instant written two ways is not newer", () => {
    const fresh = o("a", "preparing", "2020-01-01T10:00:00Z", "2020-01-01T10:03:00Z");
    const sameInstant = o("a", "accepted", "2020-01-01T10:00:00Z", "2020-01-01T10:03:00+00:00");
    expect(mergeOrder([fresh], sameInstant)[0].status).toBe("accepted");   // equal instants: the incoming copy wins
    const older = o("a", "placed", "2020-01-01T10:00:00Z", "2020-01-01T10:02:59.999+00:00");
    expect(mergeOrder([fresh], older)[0].status).toBe("preparing");
  });
  it("does not change the list it is given", () => {
    const base = [o("a", "placed", "2026-10-14T10:00:00Z")];
    mergeOrder(base, o("b", "placed", "2026-10-14T10:05:00Z"));
    expect(base).toHaveLength(1);
  });
});

describe("kitchenOrders and labels", () => {
  it("shows orders until the rider has them", () => {
    const list = ["placed", "accepted", "preparing", "ready", "out_for_delivery", "delivered"].map((s, i) => o("o" + i, s, "2026-10-14T10:0" + i + ":00Z"));
    expect(kitchenOrders(list).map((x) => x.status).sort()).toEqual(["accepted", "placed", "preparing", "ready"]);
  });
  it("the order number is the first 8 characters of the id", () => {
    expect(shortId("0f0f0f0f-1111-4222-8333-444444444444")).toBe("0f0f0f0f");
  });
  it("uses kitchen words for statuses", () => {
    expect([statusLabel("placed"), statusLabel("accepted"), statusLabel("preparing"), statusLabel("ready")]).toEqual(["Placed", "Accepted", "Cooking", "Ready"]);
  });
});

// ---- Story #50: rider steps and the customer tracker ----
import { hhmm, riderActions, riderOrders, trackerSteps } from "../../src/lib/kitchen";

describe("rider steps", () => {
  it("S1 a ready order can be picked up; an order on the road can be marked arriving or delivered", () => {
    expect(riderActions("ready")).toEqual([{ kind: "status", to: "out_for_delivery", label: "Pick up" }]);
    expect(riderActions("out_for_delivery")).toEqual([
      { kind: "event", event: "order.arriving", label: "Arriving" },
      { kind: "status", to: "delivered", label: "Delivered" },
      { kind: "refused", label: "Not delivered" },   // story H14
    ]);
  });
  it("the rider has no button before Ready or after Delivered", () => {
    for (const s of ["placed", "accepted", "preparing", "delivered", "nonsense"]) expect(riderActions(s)).toEqual([]);
  });
  it("the rider list holds orders that are ready or on the road", () => {
    const list = ["placed", "accepted", "preparing", "ready", "out_for_delivery", "delivered"].map((s, i) => o("o" + i, s, "2020-01-01T10:0" + i + ":00Z"));
    expect(riderOrders(list).map((x) => x.status).sort()).toEqual(["out_for_delivery", "ready"]);
  });
});

describe("customer tracker", () => {
  it("S2 shows all six steps in order, with what is done, current and still to come", () => {
    const steps = trackerSteps("preparing");
    expect(steps.map((s) => s.label)).toEqual(["Placed", "Accepted", "Cooking", "Ready", "On the way", "Delivered"]);
    expect(steps.map((s) => s.state)).toEqual(["done", "done", "current", "todo", "todo", "todo"]);
  });
  it("S2 ends at Delivered: every step done, the last one current", () => {
    expect(trackerSteps("delivered").map((s) => s.state)).toEqual(["done", "done", "done", "done", "done", "current"]);
  });
  it("an unknown status shows nothing done", () => {
    expect(trackerSteps("nonsense").every((s) => s.state === "todo")).toBe(true);
  });
  it("one label map for the kitchen and the customer", () => {
    expect([statusLabel("placed"), statusLabel("out_for_delivery"), statusLabel("delivered")]).toEqual(["Placed", "On the way", "Delivered"]);
  });
});

describe("H11 kitchen tabs", () => {
  const o = (status: string, created_at: string) => ({ id: created_at, session_id: "s", status, address: "", items: [], total_paise: 100, created_at, updated_at: created_at });
  it("new, cooking and ready tickets come oldest first", () => {
    const rows = [o("placed", "2026-10-24T10:05:00Z"), o("placed", "2026-10-24T10:01:00Z"), o("preparing", "2026-10-24T10:02:00Z"), o("accepted", "2026-10-24T10:00:00Z"), o("ready", "2026-10-24T09:59:00Z"), o("delivered", "2026-10-24T09:00:00Z")];
    expect(newTickets(rows).map((r) => r.created_at)).toEqual(["2026-10-24T10:01:00Z", "2026-10-24T10:05:00Z"]);
    expect(cookingTickets(rows).map((r) => r.created_at)).toEqual(["2026-10-24T10:00:00Z", "2026-10-24T10:02:00Z"]);
    expect(readyTickets(rows)).toHaveLength(1);
  });
  it("an online order comes to the kitchen when it is paid, not before; cash comes at once", () => {
    const at = "2026-12-24T10:00:00Z";
    const online = { ...o("placed", at), id: "online", payment_method: "online", paid_at: null };
    expect(newTickets([online])).toEqual([]);
    expect(newTickets([{ ...online, paid_at: at }]).map((r) => r.id)).toEqual(["online"]);
    expect(newTickets([{ ...o("placed", at), id: "cash", payment_method: "cod" }, { ...o("placed", at), id: "older row" }]).map((r) => r.id)).toEqual(["cash", "older row"]);
  });
  it("deliveredToday keeps only today's delivered orders, newest first", () => {
    const now = new Date("2026-10-24T20:00:00");
    const rows = [{ status: "delivered", updated_at: "2026-10-24T18:00:00", total_paise: 1 }, { status: "delivered", updated_at: "2026-10-24T19:00:00", total_paise: 2 }, { status: "delivered", updated_at: "2026-10-23T19:00:00", total_paise: 3 }, { status: "ready", updated_at: "2026-10-24T19:30:00", total_paise: 4 }];
    expect(deliveredToday(rows, now).map((r) => r.total_paise)).toEqual([2, 1]);
  });
});

it("the rider's jobs come oldest first: the one waiting longest is in hand", () => {
  const o = (status: string, created_at: string) => ({ id: created_at, session_id: "s", status, address: "", items: [], total_paise: 1, created_at, updated_at: created_at });
  expect(riderOrders([o("ready", "2026-10-24T10:10:00Z"), o("out_for_delivery", "2026-10-24T10:00:00Z"), o("placed", "2026-10-24T09:00:00Z")]).map((r) => r.created_at)).toEqual(["2026-10-24T10:00:00Z", "2026-10-24T10:10:00Z"]);
});

it("outsideHours handles a kitchen that closes after midnight", () => {
  expect(outsideHours("10:00", "22:00", "23:00")).toBe(true);
  expect(outsideHours("10:00", "22:00", "12:00")).toBe(false);
  expect(outsideHours("18:00", "02:00", "01:00")).toBe(false);   // open across midnight
  expect(outsideHours("18:00", "02:00", "03:00")).toBe(true);
  expect(outsideHours("18:00", "02:00", "17:00")).toBe(true);
  expect(outsideHours(null, "02:00", "03:00")).toBe(false);
});

it("staffLabel says New for a placed order and the usual word otherwise", () => {
  expect(staffLabel("placed")).toBe("New");
  expect(staffLabel("preparing")).toBe("Cooking");
});

// Story #229: the cash day ends at the kitchen's closing time, not at midnight.
import { dayOf } from "../../src/lib/kitchen";
describe("dayOf and deliveredToday across closing time", () => {
  const night = { opens: "18:00", closes: "02:00" };
  const t = (d: number, h: number, m = 0) => new Date(2026, 9, d, h, m).toISOString();
  it("a kitchen that closes past midnight keeps 23:30 and 00:10 in one day", () => {
    expect(dayOf(t(23, 23, 30), night)).toBe(dayOf(t(24, 0, 10), night));
    expect(dayOf(t(24, 1, 59), night)).toBe(dayOf(t(23, 19), night));
    expect(dayOf(t(24, 2, 0), night)).not.toBe(dayOf(t(23, 19), night));   // 02:00 starts the next day
  });
  it("a kitchen that closes before midnight, or with no hours, uses the calendar day", () => {
    expect(dayOf(t(23, 23, 30), { opens: "10:00", closes: "23:00" })).not.toBe(dayOf(t(24, 0, 10), { opens: "10:00", closes: "23:00" }));
    expect(dayOf(t(23, 23, 30), null)).not.toBe(dayOf(t(24, 0, 10), null));
  });
  it("deliveredToday follows the kitchen's day", () => {
    const o = { status: "delivered", updated_at: t(23, 23, 30), total_paise: 100 };
    expect(deliveredToday([o], new Date(t(24, 0, 10)), night)).toHaveLength(1);
    expect(deliveredToday([o], new Date(t(24, 0, 10)))).toHaveLength(0);
  });
});

// Story #230: a ticket the cook had on Cooking that turns cancelled stays a minute with a Cancelled stamp.
import { justCancelled } from "../../src/lib/kitchen";
describe("justCancelled", () => {
  const at = (s: number) => new Date(2026, 9, 24, 20, 0, s);
  const o = (status: string, updated: Date, id = "a"): Order => ({ id, session_id: "s", status, address: "", items: [], total_paise: 1, created_at: updated.toISOString(), updated_at: updated.toISOString() });
  it("keeps a seen ticket that was cancelled under a minute ago, drops it after", () => {
    const seen = new Set(["a"]);
    expect(justCancelled([o("cancelled", at(5))], seen, at(30)).map((x) => x.id)).toEqual(["a"]);
    expect(justCancelled([o("cancelled", at(5))], seen, at(66))).toEqual([]);
  });
  it("ignores a cancelled order the cook never had on Cooking, and orders that are not cancelled", () => {
    expect(justCancelled([o("cancelled", at(5), "b")], new Set(["a"]), at(30))).toEqual([]);
    expect(justCancelled([o("preparing", at(5))], new Set(["a"]), at(30))).toEqual([]);
  });
});

// Story #231: minutes away from the rider's last fresh location to the kitchen.
import { minutesAway } from "../../src/lib/kitchen";
describe("minutesAway", () => {
  const now = new Date("2026-10-25T12:00:00Z");
  const kitchen = { lat: 28.5535, lng: 77.1935 };
  it("about 1.1 km at scooter speed is 3 to 4 minutes", () => {
    const m = minutesAway({ lat: 28.5494, lng: 77.2001, updated_at: "2026-10-25T11:58:00Z" }, kitchen, now);
    expect(m).toBeGreaterThanOrEqual(3);
    expect(m).toBeLessThanOrEqual(4);
  });
  it("a location older than ten minutes, or missing, gives null", () => {
    expect(minutesAway({ lat: 28.5494, lng: 77.2001, updated_at: "2026-10-25T11:40:00Z" }, kitchen, now)).toBeNull();
    expect(minutesAway({ lat: null, lng: null, updated_at: "2026-10-25T11:59:00Z" }, kitchen, now)).toBeNull();
    expect(minutesAway({ lat: 28.5494, lng: 77.2001, updated_at: "2026-10-25T11:59:00Z" }, { lat: null, lng: null }, now)).toBeNull();
  });
  it("never says 0: the rider at the door is 1 minute", () => {
    expect(minutesAway({ lat: 28.5535, lng: 77.1935, updated_at: "2026-10-25T11:59:00Z" }, kitchen, now)).toBe(1);
  });
});

// Story 1454 (board KC1): a cancelled row says the word once, with who or why.
import { cancelLine } from "../../src/lib/kitchen";
describe("cancelLine", () => {
  const o = (extra: object) => ({ status: "cancelled", ...extra });
  it("the customer's cancel says Cancelled by the customer · stop cooking", () => {
    expect(cancelLine(o({ cancelled_by: "customer", cancel_reason: "cancelled by customer" }))).toBe("Cancelled by the customer · stop cooking");
    expect(cancelLine(o({ cancel_reason: "cancelled by customer" }))).toBe("Cancelled by the customer · stop cooking");   // an old row, read from its text
    expect(cancelLine(o({}))).toBe("Cancelled by the customer · stop cooking");
  });
  it("the kitchen's or admin's own reason takes the place of by the customer", () => {
    expect(cancelLine(o({ cancelled_by: "kitchen", cancel_reason: "Paneer is over" }))).toBe("Cancelled · Paneer is over · stop cooking");
  });
  it("review of PR 1477: only the customer's cancel says by the customer; no reason says no reason; the rider's code is said in words", () => {
    expect(cancelLine(o({ cancelled_by: "kitchen", cancel_reason: "" }))).toBe("Cancelled · stop cooking");
    expect(cancelLine(o({ cancelled_by: "admin" }))).toBe("Cancelled · stop cooking");
    expect(cancelLine(o({ cancelled_by: "rider", cancel_reason: "refused_at_door" }))).toBe("Cancelled · refused at the door · stop cooking");
    expect(cancelLine(o({ cancel_reason: "refused_at_door" }))).toBe("Cancelled · refused at the door · stop cooking");   // an old row, read from its code
  });
  it("the word cancelled shows once", () => {
    for (const x of [o({ cancel_reason: "cancelled by customer" }), o({ cancelled_by: "admin", cancel_reason: "Cancelled: duplicate order" })])
      expect(cancelLine(x).match(/cancel/gi)).toHaveLength(1);
  });
});


it("item 2: an old stuck job never hides the new one: orders from the last 12 hours come first, the stuck ones after", () => {
  const o = (id: string, status: string, created_at: string) => ({ id, session_id: "s", status, address: "", items: [], total_paise: 1, created_at, updated_at: created_at });
  const now = Date.parse("2026-11-30T20:00:00Z");
  const list = [o("stuck", "out_for_delivery", "2026-11-29T20:00:00Z"), o("new-b", "ready", "2026-11-30T19:50:00Z"), o("new-a", "ready", "2026-11-30T19:40:00Z")];
  expect(riderOrders(list, now).map((r) => r.id)).toEqual(["new-a", "new-b", "stuck"]);
});

describe("item 18: a kitchen row of another day shows its date", () => {
  const at = (d: number, h: number, m: number) => new Date(2026, 10, d, h, m).toISOString();   // local time, so the test holds in any zone
  const now = new Date(2026, 10, 30, 21, 0).getTime();
  it("today shows the time only, as before", () => { expect(hhmm(at(30, 19, 0), now)).toBe("19:00"); });
  it("yesterday and older show the date and the time, 24 hour", () => {
    expect(hhmm(at(29, 19, 0), now)).toBe("29 Nov 19:00");
    expect(hhmm(at(1, 8, 5), now)).toBe("1 Nov 08:05");
  });
  it("across midnight: 23:50 last night is yesterday, 00:10 this morning is today", () => {
    const midnight = new Date(2026, 11, 1, 0, 30).getTime();
    expect(hhmm(new Date(2026, 10, 30, 23, 50).toISOString(), midnight)).toBe("30 Nov 23:50");
    expect(hhmm(new Date(2026, 11, 1, 0, 10).toISOString(), midnight)).toBe("00:10");
  });
});

// Item 30 (QA 1 Dec): a cancelled order is never cash owed, whatever day it is from. "From older days" on the hand-over sheet and the rider's older cash count delivered cash orders only.
import { cashByRider } from "../../src/lib/kitchen";
import { olderDue } from "../../src/lib/pastDays";
describe("cancelled orders are never cash owed (item 30)", () => {
  const o = (id: string, status: string, over: Record<string, unknown> = {}) => ({ id, status, rider_id: "r1", total_paise: 32000, paid_by: "cash", cash_handed_at: null, created_at: "2026-11-28T10:00:00Z", updated_at: "2026-11-28T10:30:00Z", delivered_at: status === "delivered" ? "2026-11-28T10:30:00Z" : null, ...over }) as never;
  const all = [o("ddb6a500", "cancelled"), o("older-delivered", "delivered"), o("today", "delivered", { created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:30:00Z", delivered_at: "2026-12-01T10:30:00Z" })];
  it("the hand-over sheet's older cash leaves out the cancelled order", () => {
    const rows = cashByRider([all[2]], all);
    expect(rows).toEqual([{ rider_id: "r1", inHand: 32000, handed: 0, older: 32000 }]);   // only the delivered one of 28 Nov
  });
  it("the rider's older cash leaves out the cancelled order", () => {
    expect(olderDue(all, new Date("2026-12-01T12:00:00Z")).paise).toBe(32000);
  });
  it("a cancelled order alone is no cash at all", () => {
    expect(cashByRider([], [all[0]])).toEqual([]);
    expect(olderDue([all[0]], new Date("2026-12-01T12:00:00Z")).paise).toBe(0);
  });
});

describe("dueLine after the purge (story 1884)", () => {
  it("says Another reason when the words were wiped, so the red line stays", () => {
    expect(dueLine({ status: "delivered", money_due_reason: "other", money_due_note: null })).toBe("! Money not collected · Another reason");
    expect(dueLine({ status: "delivered", money_due_reason: "other", money_due_note: "Knows the rider" })).toBe("! Money not collected · Knows the rider");
    expect(dueLine({ status: "delivered", money_due_reason: null, money_due_note: null })).toBeNull();
  });
});
