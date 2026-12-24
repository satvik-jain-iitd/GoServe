// 24 Dec 2026: people are asked for apart from the order, and each app reads only what it shows.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cashInHand, isCash, mergeOrder, type Order } from "../../src/lib/kitchen";
import { fetchOrders, ORDER_COLS } from "../../src/lib/live";
import { withPeople } from "../../src/lib/people";

const person = (id: string) => ({ order_id: id, customer_name: "Asha", customer_phone: "9876500009", address: "Flat 4", pin_code: "110016", drop_lat: 28.5, drop_lng: 77.2, money_due_note: null });
const row = (id: string, o: Partial<Order> = {}): Order => ({ id, session_id: "s", status: "ready", items: [], total_paise: 100, created_at: "2026-12-24T10:00:00Z", updated_at: "2026-12-24T10:00:00Z", ...o });
// A client that writes down what was asked and answers page by page.
const client = (rows: Order[], rpc = vi.fn(async (_f: string, a: { p_orders: string[] }) => ({ data: a.p_orders.map(person), error: null }))) => {
  const asked: { cols: string; or: string | null; eq: string[] }[] = [];
  const from = () => {
    const q: any = { cols: "", keep: null, eqs: [] };
    q.select = (c: string) => { q.cols = c; return q; };
    q.eq = (c: string, v: string) => { q.eqs = [c, v]; return q; };
    q.or = (k: string) => { q.keep = k; return q; };
    q.order = () => q;
    q.range = async (a: number, b: number) => { asked.push({ cols: q.cols, or: q.keep, eq: q.eqs }); return { data: rows.slice(a, b + 1), error: null }; };
    return q;
  };
  return { c: { from, rpc: async (f: string, a: any) => (f === "rider_past_days" ? { data: { days: 7 }, error: null } : rpc(f, a)) } as any, asked, rpc };
};
afterEach(() => vi.useRealTimers());

describe("what each app reads of an order", () => {
  it("never asks for the person's columns, and never for all of them", async () => {
    for (const c of ["customer_name", "customer_phone", "address", "pin_code", "drop_lat", "drop_lng", "money_due_note", "*"]) expect(ORDER_COLS.split(", ")).not.toContain(c);
    for (const column of ["kitchen_id", "session_id", "rider_id"] as const) {
      const t = client([row("a")]);
      await fetchOrders(t.c, { column, value: "v" });
      expect(t.asked[0].cols).toBe(ORDER_COLS);
      expect(t.asked[0].eq).toEqual([column, "v"]);
    }
  });
  it("the kitchen reads live jobs, today and yesterday, and cash still held; it asks for no person", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-24T13:00:00Z") });
    const t = client([row("a")]);
    const got = await fetchOrders(t.c, { column: "kitchen_id", value: "k" });
    expect(t.asked[0].or).toMatch(/^status\.not\.in\.\(delivered,cancelled\),created_at\.gte\.2026-12-2[23]T.*,and\(status\.eq\.delivered,cash_handed_at\.is\.null,paid_by\.eq\.cash\)$/);
    expect(t.rpc).not.toHaveBeenCalled();
    expect(got[0].address).toBeUndefined();
  });
  it("the rider and the customer get the person with the order", async () => {
    for (const column of ["session_id", "rider_id"] as const) expect((await fetchOrders(client([row("a")]).c, { column, value: "v" }))[0]).toMatchObject({ id: "a", address: "Flat 4", customer_phone: "9876500009", drop_lat: 28.5 });
  });
  it("a list longer than one page is read whole", async () => {
    const t = client(Array.from({ length: 1001 }, (_, i) => row(`o${i}`)));
    expect(await fetchOrders(t.c, { column: "session_id", value: "v" })).toHaveLength(1001);
    expect(t.asked).toHaveLength(2);
    expect(t.rpc).toHaveBeenCalledTimes(6);   // 200 people at a time
  });
});

describe("withPeople", () => {
  it("leaves an order whose person the server does not give as it is, and an error is an error", async () => {
    const some = await withPeople({ rpc: async () => ({ data: [person("a")], error: null }) }, [row("a"), row("b")]);
    expect([some[0].address, some[1].address, "order_id" in some[0]]).toEqual(["Flat 4", undefined, false]);
    expect(await withPeople({ rpc: async () => ({ data: null, error: { message: "x" } }) }, [row("a")]), "the person could not be read: the order still shows").toEqual([row("a")]);
    const known = { ...row("a"), address: "Flat 4", customer_phone: "9876500009" };
    expect(mergeOrder([known], row("a"))[0], "and what was known of him stays").toMatchObject({ address: "Flat 4", customer_phone: "9876500009" });
  });
});

describe("the live line does not carry the person", () => {
  it("what is known of him stays when a step arrives, and a newer read replaces it", () => {
    const known = row("a", { address: "Flat 4", customer_name: "Asha", customer_phone: "9876500009", drop_lat: 28.5, drop_lng: 77.2 });
    const after = mergeOrder([known], row("a", { status: "out_for_delivery", updated_at: "2026-12-24T10:05:00Z" }))[0];
    expect(after).toMatchObject({ status: "out_for_delivery", address: "Flat 4", customer_phone: "9876500009", drop_lat: 28.5 });
    expect(mergeOrder([after], row("a", { address: "Flat 9", updated_at: "2026-12-24T10:06:00Z" }))[0].address).toBe("Flat 9");
  });
});

describe("the rider's cash", () => {
  it("is only what was written down as cash: money that was not collected is not in his pocket", () => {
    const done = (paid_by: string | null, total_paise: number) => ({ status: "delivered", updated_at: "2026-12-24T10:00:00Z", total_paise, paid_by });
    expect([null, "cash", "upi_door", "online"].map((p) => isCash(done(p, 1)))).toEqual([false, true, false, false]);
    expect(cashInHand([done("cash", 20000), done(null, 20000), done("online", 5000)])).toBe(20000);
  });
});
