// Paying online, against the real server; the payment company is played by the city's edge. Whatever comes late, twice or never: the customer pays once, or gets everything back.
import { expect, test } from "@playwright/test";
import { app, ask, clean, db, edge, fair, fn, guest, heard, hook, older, placeByCall, staff, statusOf, tick, until, type Person } from "./world";

let me: Person, cook: Person, owner: Person;
test.beforeEach(async () => {
  clean(); await edge.set({ reset: true }); db("update settings set value = '[\"card\", \"upi\"]' where name = 'pay_online_ways'");
  me = await guest("Asha"); cook = await staff("Sunita", "kitchen"); owner = await staff("Satvik", "admin"); app(me, "customer"); app(cook, "kitchen"); app(owner, "admin");
});
const begin = async (): Promise<{ id: string; ref: string; total: number }> => {
  const o = await placeByCall(me, "Dal Makhani", { method: "online" }); expect(o.body, JSON.stringify(o.body)).toMatchObject({ ok: true });
  const id = o.body.order.id as string, c = await fn(me, "payments/create", { order_id: id });
  expect(c.body).toMatchObject({ ok: true, provider: "razorpay", amount_paise: o.body.order.total_paise, currency: "INR" });
  return { id, ref: c.body.provider_order_id, total: o.body.order.total_paise };
};
const paid = (id: string) => db<{ at: string | null }>(`select paid_at as at from orders where id = '${id}'`)[0].at !== null;
const rings = async () => (await heard(cook, "kitchen")).filter((m) => JSON.stringify(m).includes("kitchen_ring")).length;
const refunds = (id: string) => db<{ state: string; amount_paise: number }>(`select state, amount_paise from refunds where order_id = '${id}'`);
const back = async () => (await edge.seen()).filter((s) => s.kind === "razorpay" && /POST .*refund/.test(String(s.call))).length;
const books = async () => Object.values(Object.fromEntries((await ask(owner, "money_balances_v1")).map((b: { acct: string; paise: number }) => [b.acct, b.paise]))).reduce((x, y) => Number(x) + Number(y), 0);

test("he pays, the message comes twice: the kitchen rings only after the money, and once", async () => {
  const o = await begin();
  tick(); await new Promise((r) => setTimeout(r, 1200));
  expect(await rings(), "nobody cooks for money that is not there").toBe(0);
  expect(await ask(cook, "act_on_order", { p_order: o.id, p_action: "accept", p_arg: null })).toMatchObject({ ok: false, error: "awaiting_payment" });
  const pay = await edge.pay(o.ref);
  expect((await hook("payment.captured", pay, "a stranger's secret")).status).toBe(400);
  expect(paid(o.id)).toBe(false);
  expect([(await hook("payment.captured", pay)).status, (await hook("payment.captured", pay)).status, (await hook("order.paid", pay)).status]).toEqual([200, 200, 200]);
  expect(paid(o.id)).toBe(true);
  await until(rings, (n) => n === 1, "the kitchen is rung");
  expect((await fn(me, "payments/create", { order_id: o.id })).body).toMatchObject({ ok: false, error: "already_paid" });
  expect(refunds(o.id)).toEqual([]);
  expect(await books()).toBe(0); await fair();
});

test("the message never comes: his app asks when he is back, and if it does not, the clock does", async () => {
  const a = await begin(); await edge.pay(a.ref);
  expect((await fn(me, "payments/check", { order_id: a.id })).body).toEqual({ ok: true, paid: true });
  expect(paid(a.id)).toBe(true);
  db(`update orders set created_at = created_at - interval '5 minutes' where id = '${a.id}'`);
  const b = await begin(); await edge.pay(b.ref);
  expect((await fn(await guest("Stranger"), "payments/check", { order_id: b.id })).status).toBe(404);
  db("update payments set created_at = created_at - interval '3 minutes'"); tick();   // his phone is off: nobody asks but the clock
  await until(() => paid(b.id), (v) => v, "the clock found the money");
  expect(await books()).toBe(0); await fair();
});

test("he never pays: after 15 minutes the order ends, and money that still comes goes back by itself, once", async () => {
  const o = await begin();
  expect((await fn(me, "payments/check", { order_id: o.id })).body).toEqual({ ok: true, paid: false });
  older(o.id, 16); tick();
  await until(() => statusOf(o.id), (s) => s === "cancelled", "the order ends");
  expect(await rings()).toBe(0);
  const pay = await edge.pay(o.ref); await hook("payment.captured", pay); await hook("payment.captured", pay);
  expect(statusOf(o.id), "an order that ended does not come back").toBe("cancelled");
  tick(); await until(() => refunds(o.id), (r) => r.length === 1 && r[0].state === "done", "the money is on its way back");
  expect(refunds(o.id)[0].amount_paise).toBe(o.total);
  tick(); tick(); await new Promise((r) => setTimeout(r, 1000)); expect(await back(), "sent back once").toBe(1);
  expect(await books()).toBe(0); await fair();
});

test("he paid and the kitchen cannot cook it: all of it goes back; the company is down first, the money still goes, once", async () => {
  const o = await begin(); await hook("payment.captured", await edge.pay(o.ref));
  await edge.set({ razorpay: "down" });
  expect(await ask(owner, "act_on_order", { p_order: o.id, p_action: "cancel", p_arg: "The dish is finished" })).toMatchObject({ ok: true });
  tick(); await until(() => db<{ tries: number }>(`select tries from refunds where order_id = '${o.id}'`), (r) => r.length === 1 && Number(r[0].tries) >= 1, "it was tried");
  expect(refunds(o.id)[0].state).toBe("due");
  await edge.set({ razorpay: "ok" }); db("update refunds set next_at = now()"); tick();
  await until(() => refunds(o.id), (r) => r[0].state === "done", "it went when they were back");
  expect(refunds(o.id)).toEqual([{ state: "done", amount_paise: o.total }]);
  await until(() => heard(me, "customer"), (m) => m.some((x) => x.title === "We could not take your order" && x.body === `Your ₹${o.total / 100} comes back in 5 to 7 days. The dish is finished.`), "he is told what happened and when his money comes");
  expect(await books()).toBe(0); await fair();
});

test("he changes his mind and pays at the door: the order goes on, and if the UPI money comes after all, it goes back", async () => {
  const o = await begin();
  expect((await fn(me, "payments/switch-to-cash", { order_id: o.id })).body).toEqual({ ok: true });
  await until(rings, (n) => n === 1, "now the kitchen is rung");
  expect(await ask(cook, "act_on_order", { p_order: o.id, p_action: "accept", p_arg: null })).toMatchObject({ ok: true });
  await hook("payment.captured", await edge.pay(o.ref)); tick();
  await until(() => [paid(o.id), refunds(o.id)] as const, ([p, r]) => p !== (r.length === 1), "either the order is paid now, or the money goes back; never both, never neither");
  expect(statusOf(o.id)).toBe("accepted");
  expect(await books()).toBe(0); await fair();
});
