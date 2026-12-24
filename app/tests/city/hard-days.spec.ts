// The days on which something is broken: an app is closed, nobody answers, the message service is down, the same tap twice. The clock of the server is moved by hand, so nothing here sleeps.
import { expect, test } from "@playwright/test";
import { ask, clean, customer, db, edge, fair, KITCHEN, older, orders, phone, sees, staff, statusOf, tap, tick, told, until, type Person, type Phone } from "./world";

const titles = async (p: Phone) => (await told(p)).filter((m) => !m.stop).map((m) => m.title);
/** The next round of a ring is due now, not in 15 seconds. */
const round = async () => { db("update notices set next_at = now() where closed_at is null and next_at is not null and round > 0"); db("update notice_sends set made_at = made_at - interval '61 seconds' where sent_at is not null"); tick(); };
/** Rings until the phone has been asked n times, each time through the real sender. */
const rings = async (p: Phone, n: number) => { for (let i = (await told(p)).length; i < n; i++) { await round(); await until(() => told(p), (m) => m.length > i, `ring ${i + 1}`); } };
let cook: Person, owner: Person;
test.beforeEach(async () => { clean(); await edge.set({ reset: true }); cook = await staff("Sunita", "kitchen"); owner = await staff("Satvik", "admin"); });

test("the kitchen's app is closed and nobody answers: it rings on, your phone rings at 4, the order ends at 10 and everybody knows", async ({ browser }) => {
  const k = await phone(browser, "kitchen", { who: cook }), a = await phone(browser, "admin", { who: owner }), c = await customer(browser);
  await until(() => db("select 1 as x from notice_devices where app in ('kitchen', 'admin')"), (r) => r.length === 2, "both phones are known");
  await k.page.close(); await a.page.close();   // both apps are closed; only the phones' own alerts are left
  const id = await orders(c, ["Dal Makhani"]);
  for (let i = 1; i <= 4; i++) { await until(() => told(k), (m) => m.length === i, `ring ${i}`); await round(); }
  expect(new Set((await told(k)).map((m) => m.title))).toEqual(new Set(["New order"]));
  older(id, 5); tick();
  const mine = (await until(() => told(a), (m) => m.length > 0, "your phone rings"))[0];
  expect(mine).toMatchObject({ kind: "no_answer", level: "ring", title: "Hauz Khas Kitchen: no answer" });
  older(id, 6); tick();
  expect(statusOf(id), "eleven minutes alone are not enough: the phone was not asked 12 times yet").toBe("placed");
  await rings(k, 13); tick();
  await until(() => statusOf(id), (s) => s === "cancelled", "the order ends by itself");
  await sees(c, /cancel/i);
  await until(() => titles(c), (t) => t.includes("We cancelled your order"), "the customer is told why");
  expect((await told(c)).at(-1).body).toBe("The kitchen did not answer. Nothing to pay.");
  await until(() => told(k), (m) => m.at(-1)?.stop === true, "the ring ends");
  expect(db(`select open from kitchens where id = '${KITCHEN}'`)[0]).toEqual({ open: false });   // nobody else runs into the same silence
  await fair();
});

test("you tap I am on it: your ring stops, the order gets its 15 minutes, and the kitchen's yes changes your line without a sound", async ({ browser }) => {
  const k = await phone(browser, "kitchen", { who: cook }), a = await phone(browser, "admin", { who: owner }), c = await customer(browser);
  const id = await orders(c, ["Dal Makhani"]);
  await until(() => told(k), (m) => m.length > 0, "the kitchen rings");
  older(id, 5); tick();
  const mine = (await until(() => told(a), (m) => m.length > 0, "your phone rings"))[0];
  expect(await tap(mine, "on_it")).toEqual({ ok: true });
  await until(() => told(a), (m) => m.at(-1)?.stop === true, "your ring ends");
  await rings(k, 13); older(id, 6); tick();
  expect(statusOf(id)).toBe("placed");
  expect(await ask(cook, "act_on_order", { p_order: id, p_action: "accept", p_arg: null })).toMatchObject({ ok: true });
  await sees(c, /Accepted/);
  await fair();
});

test("the message service is down, hangs, and forgets a phone: nothing is lost, nobody waits for another, a dead phone is not tried again", async ({ browser }) => {
  const k = await phone(browser, "kitchen", { who: cook }), k2 = await phone(browser, "kitchen", { who: cook }), c = await customer(browser);
  await until(() => db("select 1 as x from notice_devices where app = 'kitchen'"), (r) => r.length === 2, "two phones in the kitchen");
  await edge.set({ push: "down" });
  const id = await orders(c, ["Dal Makhani"]);
  await expect(k.page.getByRole("button", { name: `Open ticket ${id.slice(0, 8)}` })).toBeVisible();   // the open page does not need the message
  await until(() => db("select tries from notice_sends s join notices n on n.id = s.notice_id where n.app = 'kitchen'"), (r) => r.length > 0 && r.every((x) => Number(x.tries) >= 1), "it was tried");
  await edge.set({ push: "ok", dead: [k2.id] });
  await round();
  await until(() => db<{ n: number }>("select count(*)::int as n from notice_sends s join notices n on n.id = s.notice_id where n.app = 'kitchen' and s.sent_at is not null")[0].n, (n) => n > 0, "it left when the service was back");
  await until(() => db("select 1 as x from notice_devices where dead_at is not null"), (r) => r.length === 1, "the dead phone is known as dead");
  const before = (await told(k2)).length;
  await round();
  expect((await told(k2)).length).toBe(before);
  // It hangs: twenty at once wait three seconds each, and the call still ends.
  await edge.set({ push: "hang" }); await round();
  await until(() => db<{ tries: number }>("select tries from notice_sends where sent_at is null and not stop and error is null order by id desc limit 1"), (r) => r.length === 1 && Number(r[0].tries) >= 1, "it was tried, given up after three seconds, and stays in the line");
  await edge.set({ push: "ok" });
  expect(await ask(cook, "act_on_order", { p_order: id, p_action: "accept", p_arg: null })).toMatchObject({ ok: true });
  await sees(c, /Accepted/);
  await fair();
});

test("our own functions are down when the order comes: the alert waits and leaves with the next step of the clock", async ({ browser }) => {
  const k = await phone(browser, "kitchen", { who: cook }), c = await customer(browser);
  await until(() => db("select 1 as x from notice_devices where app = 'kitchen'"), (r) => r.length === 1, "the phone is known");
  const id = await orders(c, ["Dal Makhani"]);
  await until(() => told(k), (m) => m.length === 1, "the first ring");
  await edge.set({ functions: "down" });
  db("update notices set next_at = now() where kind = 'kitchen_ring'"); tick();
  await new Promise((r) => setTimeout(r, 1500));
  expect(await told(k)).toHaveLength(1);
  await edge.set({ functions: "ok" }); db("update notice_sends set taken_at = taken_at - interval '31 seconds'"); tick();
  await until(() => told(k), (m) => m.length >= 2, "it leaves when they are back");
  expect(statusOf(id)).toBe("placed");
  await fair();
});

test("the rider's app is closed: named, he hears it three times; without a sign the next rider gets it, and he is told not to go", async ({ browser }) => {
  const rahul = await staff("Rahul", "rider"), imran = await staff("Imran", "rider");
  const r = await phone(browser, "rider", { who: rahul }), i = await phone(browser, "rider", { who: imran }), c = await customer(browser);
  await until(() => db("select 1 as x from notice_devices where app = 'rider'"), (x) => x.length === 2, "both riders' phones are known");
  db(`update riders set online = true, lat = 28.5494, lng = 77.2001, located_at = now() where user_id = '${rahul.id}'`);
  await r.page.close(); await i.page.close();
  const id = await orders(c, ["Dal Makhani"]);
  for (const step of ["accept", "prepare", "ready"]) expect(await ask(cook, "act_on_order", { p_order: id, p_action: step, p_arg: null })).toMatchObject({ ok: true });
  for (let n = 1; n <= 3; n++) { await until(() => told(r), (m) => m.length === n, `sound ${n}`); await round(); }
  expect((await told(r)).length).toBe(3);
  db(`update riders set online = true, lat = 28.55, lng = 77.2001, located_at = now() where user_id = '${imran.id}'`);
  db(`update order_riders set named_at = named_at - interval '6 minutes'`); db(`update riders set located_at = now() - interval '10 minutes' where user_id = '${rahul.id}'`); tick(); tick();
  await until(() => db<{ rider_id: string }>(`select rider_id from orders where id = '${id}'`)[0].rider_id, (x) => x === imran.id, "the next rider has it");
  await until(() => told(i), (m) => m.some((x) => x.kind === "delivery"), "and hears it");
  await until(() => told(r), (m) => m.some((x) => x.kind === "delivery_over" && x.body === "Do not pick it up."), "the first one hears that it is gone");
  const his = (await told(i)).find((x) => x.kind === "delivery");
  expect(await tap(his, "ok")).toMatchObject({ ok: true });
  expect(db(`select signed_at is not null as signed from order_riders where rider_id = '${imran.id}'`)[0]).toEqual({ signed: true });
  await fair();
});

test("the customer's page is closed and opened again: the order is still there, and the cook's second tap changes nothing", async ({ browser }) => {
  const c = await customer(browser), id = await orders(c, ["Dal Makhani"]);
  await c.page.reload();
  await sees(c, /Placed/);
  expect(db("select count(*)::int as n from orders")[0]).toEqual({ n: 1 });
  expect(await ask(cook, "act_on_order", { p_order: id, p_action: "accept", p_arg: null })).toMatchObject({ ok: true });
  expect(await ask(cook, "act_on_order", { p_order: id, p_action: "accept", p_arg: null })).toMatchObject({ error: "already_done" });   // every app reads this answer as a yes
  expect(db(`select count(*)::int as n from order_events where order_id = '${id}' and event = 'order.accepted'`)[0]).toEqual({ n: 1 });
  await fair();
});
