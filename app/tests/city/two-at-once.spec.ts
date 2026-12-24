// Two people, or two phones, at the same order at the same time; an answer that got lost on the way; and who may see what. Asked for by the QA review of 24 Dec 2026.
import { expect, test } from "@playwright/test";
import { app, ask, clean, customer, db, edge, fair, fn, guest, heard, orders, phone, placeByCall, sees, staff, statusOf, tick, told, until, type Person } from "./world";

let cook: Person, owner: Person, rahul: Person;
test.beforeEach(async () => { clean(); await edge.set({ reset: true }); cook = await staff("Sunita", "kitchen"); owner = await staff("Satvik", "admin"); rahul = await staff("Rahul", "rider"); });
const go = (who: Person, id: string, action: string, arg: string | null = null) => ask(who, "act_on_order", { p_order: id, p_action: action, p_arg: arg });
const ready = async (id: string) => { db("update riders set online = true, lat = 28.5494, lng = 77.2001, located_at = now()"); for (const s of ["accept", "prepare", "ready"]) expect(await go(cook, id, s)).toMatchObject({ ok: true }); };
const books = async () => Object.fromEntries((await ask(owner, "money_balances_v1")).map((b: { acct: string; paise: number }) => [b.acct.split(":")[0], b.paise]).filter(([, p]: [string, number]) => p !== 0));
const events = (id: string, event: string) => db(`select 1 as x from order_events where order_id = '${id}' and event = '${event}'`).length;

test("the rider knows where to go and whom to call; the cook sees neither the number nor the house", async ({ browser }) => {
  const r = await phone(browser, "rider", { who: rahul }), k = await phone(browser, "kitchen", { who: cook }), c = await customer(browser);
  const id = await orders(c, ["Dal Makhani"]);
  await k.page.getByRole("button", { name: `Open ticket ${id.slice(0, 8)}` }).click(); await expect(k.page.getByText("Dal Makhani").first()).toBeVisible();
  for (const secret of ["9876500009", "Flat 4", "Blue gate"]) expect(await k.page.locator("body").innerText()).not.toContain(secret);
  await ready(id);
  const page = r.page.locator("body");
  await expect(page).toContainText("Flat 4"); await expect(page).toContainText("Blue gate");
  await r.page.getByRole("button", { name: new RegExp(`^Pick up ${id.slice(0, 8)}`) }).click();   // with the food in his hand he may call and go
  await expect(r.page.getByRole("link", { name: /^Call / })).toHaveAttribute("href", /9876500009$/);
  await expect(r.page.getByRole("link", { name: "Navigate" })).toHaveAttribute("href", /28\.\d+.*77\.\d+/);
  expect(await ask(cook, "order_people_v1", { p_orders: [id] })).toEqual([]);
  expect(await ask(await staff("Imran", "rider"), "order_people_v1", { p_orders: [id] }), "another rider").toEqual([]);
  await fair();
});

test("Place order: two quick taps, and the answer to the first is lost: one order, one ring", async ({ browser }) => {
  const k = await phone(browser, "kitchen", { who: cook }), c = await customer(browser), p = c.page;
  let sent = 0;
  await p.route("**/functions/v1/orders", async (route) => { sent++; const answer = await route.fetch(); if (sent === 1) await route.abort("connectionreset"); else await route.fulfill({ response: answer }); });   // the server has the order; the phone never hears it
  await p.getByRole("button", { name: "Add Dal Makhani" }).click(); await p.getByRole("button", { name: /View bill/ }).click();
  await p.getByRole("button", { name: /Confirm on the map/ }).click(); await p.getByRole("button", { name: "Confirm & proceed" }).click();
  await p.getByRole("textbox", { name: /House/ }).fill("Flat 4"); await p.getByRole("button", { name: "Save address" }).click();
  const place = p.getByRole("button", { name: /Place order/ });
  await place.click(); await until(() => sent, (n) => n >= 1, "it was sent");
  await expect(async () => { if (await place.isVisible() && await place.isEnabled()) await place.dblclick(); await expect(p.getByRole("heading", { name: "Order placed" })).toBeVisible({ timeout: 3000 }); }).toPass({ timeout: 30_000 });
  expect(db("select count(*)::int as n from orders")[0]).toEqual({ n: 1 });
  tick(); await until(() => told(k), (m) => m.length >= 1, "the kitchen is rung");
  expect(new Set((await told(k)).map((m) => m.send)).size).toBe((await told(k)).length);
  expect(db("select count(*)::int as n from notices where kind = 'kitchen_ring'")[0]).toEqual({ n: 1 });
  await fair();
});

test("Accept, Ready and Delivered with the answer lost: the same tap again is a yes, one event each, the money once", async () => {
  const me = await guest("Asha"), id = (await placeByCall(me, "Dal Makhani")).body.order.id as string;
  db("update riders set online = true, lat = 28.5494, lng = 77.2001, located_at = now()");
  const twice = async (who: Person, action: string, more: object = {}) => {
    const a = await fn(who, "order-actions", { order_id: id, action, ...more }), b = await fn(who, "order-actions", { order_id: id, action, ...more });
    expect([a.status, b.status, b.body.error], action).toEqual([200, 409, "already_done"]);   // the page reads already_done as a yes (App.tsx, act)
  };
  for (const s of ["accept", "prepare", "ready"]) await twice(cook, s);
  await twice(rahul, "pickup"); await twice(rahul, "arriving"); await twice(rahul, "deliver", { method: "cash" });
  for (const e of ["accepted", "ready", "picked_up", "arriving", "delivered"]) expect(events(id, `order.${e}`), e).toBe(1);
  expect(await books()).toEqual({ rider: 24000, sales: -24000 });
  await fair();
});

test("he cancels in the same moment as the cook accepts, ten times: always one truth, and nobody hears the other", async () => {
  app(cook, "kitchen");
  for (let i = 0; i < 10; i++) {
    const me = await guest(`Guest${i}`), id = (await placeByCall(me, "Dal Makhani")).body.order.id as string; app(me, "customer");
    const [yes, no] = await Promise.all([go(cook, id, "accept"), ask(me, "cancel_order", { p_order: id, p_reason: null })]);
    const end = statusOf(id);
    // A cancel after the yes is allowed while nothing is cooking; a yes after the cancel never is.
    if (end === "accepted") expect([yes.ok, no?.order], `round ${i}`).toEqual([true, undefined]);
    else { expect(end).toBe("cancelled"); expect(no.order.status).toBe("cancelled"); expect(events(id, "order.cancelled")).toBe(1); }
    expect(events(id, "order.accepted")).toBe(yes.ok ? 1 : 0);
  }
  tick(); expect(db("select 1 as x from notices where kind = 'kitchen_ring' and closed_at is null")).toEqual([]);
  await fair();
});

test("the cook says no: the customer reads why, nothing rings on, nothing is owed", async ({ browser }) => {
  const k = await phone(browser, "kitchen", { who: cook }), c = await customer(browser), id = await orders(c, ["Dal Makhani"]);
  await until(() => told(k), (m) => m.length > 0, "the kitchen is rung");
  expect(await go(cook, id, "cancel", "A dish is finished")).toMatchObject({ ok: true });
  await expect(c.page.getByText(/A dish is finished/).first()).toBeVisible();
  await until(() => told(c), (m) => m.some((x) => x.title === "We could not take your order" && x.body === "A dish is finished. Nothing to pay."), "he is told why");
  await until(() => told(k), (m) => m.at(-1)?.stop === true, "the ring ends");
  expect(await books()).toEqual({}); expect(db("select 1 as x from refunds")).toEqual([]);
  await fair();
});

test("nobody is at home, and another says he has paid: the owner hears of it, and no cash is written into the rider's pocket", async () => {
  app(owner, "admin");
  const a = await guest("Asha"), b = await guest("Bela");
  const one = (await placeByCall(a, "Dal Makhani")).body.order.id as string; await ready(one); await go(rahul, one, "pickup");
  await ask(rahul, "rider_refused", { p_order: one }); expect(statusOf(one)).toBe("cancelled");
  await ask(rahul, "rider_refused", { p_order: one }); expect(events(one, "order.cancelled")).toBe(1);   // the same tap again
  const two = (await placeByCall(b, "Dal Makhani")).body.order.id as string; await ready(two); await go(rahul, two, "pickup"); await go(rahul, two, "arriving");
  expect(await ask(rahul, "rider_money_not_collected_v1", { p_order: two, p_reason: "says_already_paid", p_note: null })).toMatchObject({ ok: true });
  await until(() => heard(owner, "admin"), (m) => m.some((x) => x.title === "₹240: paid or not?"), "the owner is asked to look");
  const bal = await books(); expect(bal.rider ?? 0).toBe(0); expect(Object.values(bal).reduce((x, y) => Number(x) + Number(y), 0)).toBe(0);
  expect(await ask(cook, "kitchen_handover_v2", { p_rider: rahul.id, p_orders: [two], p_total_paise: 24000 })).toMatchObject({ ok: false });
  await fair();
});

test("he pays by UPI at the door: the bank has it, the rider's cash stays at nothing", async () => {
  db(`update settings set value = '["cash", "upi_door"]' where name = 'payment_methods'`);
  const id = (await placeByCall(await guest("Asha"), "Dal Makhani")).body.order.id as string; await ready(id); await go(rahul, id, "pickup");
  expect(await go(rahul, id, "deliver", "upi_door")).toMatchObject({ ok: true });
  expect(await books()).toEqual({ bank: 24000, sales: -24000 }); await fair();
});

test("two phones in one kitchen: both ring, one says yes, both are quiet, and the other's ticket has moved", async ({ browser }) => {
  const meena = await staff("Meena", "kitchen"), k1 = await phone(browser, "kitchen", { who: cook }), k2 = await phone(browser, "kitchen", { who: meena }), c = await customer(browser);
  await until(() => db("select 1 as x from notice_devices where app = 'kitchen'"), (r) => r.length === 2, "both phones are known");
  const id = await orders(c, ["Dal Makhani"]), no = id.slice(0, 8);
  for (const k of [k1, k2]) { await until(() => told(k), (m) => m.length > 0, "it rings"); await expect(k.page.getByRole("button", { name: `Open ticket ${no}` })).toBeVisible(); }
  expect(await go(cook, id, "accept")).toMatchObject({ ok: true });
  for (const k of [k1, k2]) { await until(() => told(k), (m) => m.at(-1)?.stop === true, "it is quiet"); await expect(k.page.getByRole("button", { name: `Open ticket ${no}` })).toBeHidden({ timeout: 35_000 }); }
  expect((await go(meena, id, "accept")).error).toBe("already_done");
  await fair();
});

test("the live line is cut and alerts are off: the cook's open page and the owner's still show the order within 35 seconds", async ({ browser }) => {
  const cut = async (p: Awaited<ReturnType<typeof phone>>) => { await p.context.routeWebSocket(/realtime/, (ws) => ws.close()); await p.page.reload(); };
  const k = await phone(browser, "kitchen", { who: cook, alerts: false }), a = await phone(browser, "admin", { who: owner, alerts: false }); await cut(k); await cut(a);
  await expect(k.page.locator("body")).toContainText(/Hauz Khas Kitchen|No orders|New/);
  const id = (await placeByCall(await guest("Asha"), "Dal Makhani")).body.order.id as string;
  await expect(k.page.getByRole("button", { name: `Open ticket ${id.slice(0, 8)}` })).toBeVisible({ timeout: 35_000 });
  await expect(a.page.getByText("Live 1")).toBeVisible({ timeout: 35_000 });
  await fair();
});

test("the owner cancels an order that is being cooked: all four screens and the cook's and the rider's phones say so", async ({ browser }) => {
  const k = await phone(browser, "kitchen", { who: cook }), r = await phone(browser, "rider", { who: rahul }), a = await phone(browser, "admin", { who: owner }), c = await customer(browser);
  const id = await orders(c, ["Dal Makhani"]); await ready(id);
  await until(() => told(r), (m) => m.some((x) => x.kind === "delivery"), "the rider is named");
  expect(await go(owner, id, "cancel", "The kitchen has no gas")).toMatchObject({ ok: true });
  expect((await go(owner, id, "cancel", "The kitchen has no gas")).error).toBe("already_done");
  await until(() => told(r), (m) => m.some((x) => x.kind === "delivery_over" && x.body === "Do not pick it up."), "the rider is stopped");
  await until(() => told(k), (m) => m.some((x) => x.title === "Cancelled. Stop cooking"), "the cook is stopped");
  await until(() => told(c), (m) => m.some((x) => /cancelled your order/.test(x.title)), "the customer is told");
  await sees(c, /cancel/i); await expect(a.page.getByText("Done 1")).toBeVisible({ timeout: 35_000 });
  await expect(r.page.getByRole("button", { name: new RegExp(`^Pick up ${id.slice(0, 8)}`) })).toBeHidden({ timeout: 35_000 });
  await fair();
});

test("an account with an order on the way cannot be deleted; afterwards it can, and the number can order again", async () => {
  const me = await guest("Asha"), id = (await placeByCall(me, "Dal Makhani")).body.order.id as string;
  const del = () => ask(me, "delete_my_account");
  expect(JSON.stringify(await del())).toMatch(/order/i); expect(statusOf(id)).toBe("placed");
  await ready(id); await go(rahul, id, "pickup"); await go(rahul, id, "deliver", "cash");
  await del(); expect(db(`select 1 as x from customers where user_id = '${me.id}' and name is not null`)).toEqual([]);
  expect((await placeByCall(await guest("Asha2"), "Dal Makhani")).body).toMatchObject({ ok: true });
  expect(await books()).toEqual({ rider: 24000, sales: -24000 });   // the bill stays, without the person
  await fair();
});

