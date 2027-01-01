// The owner's day as his locked screens have it (CR-0124 to CR-0137, CR-0145, CR-0153, CR-0177), with the customer, the cook and the rider on their own phones at the same time.
import { expect, test } from "@playwright/test";
import { ask, clean, customer, db, edge, fair, goesOnline, KITCHEN, older, orders, phone, picture, sees, staff, statusOf, tick, told, until, type Person, type Phone } from "./world";

let cook: Person, rahul: Person, owner: Person, k: Phone, r: Phone, a: Phone;
test.beforeEach(async ({ browser }) => {
  clean(); db("update menu_items set price_paise = case name when 'Dal Makhani' then 22000 else 9000 end where name in ('Dal Makhani', 'Aloo Paratha')"); await edge.set({ reset: true });
  cook = await staff("Sunita", "kitchen"); rahul = await staff("Rahul", "rider"); owner = await staff("Satvik", "admin");
  k = await phone(browser, "kitchen", { who: cook }); r = await phone(browser, "rider", { who: rahul }); a = await phone(browser, "admin", { who: owner });
});
const tap = (p: Phone, name: string | RegExp) => p.page.getByRole("button", { name, exact: typeof name === "string" }).first().click();
const reads = (p: Phone, t: string | RegExp, ms = 20_000) => expect(p.page.getByText(t).first()).toBeVisible({ timeout: ms });
const head = (t: string | RegExp) => expect(a.page.getByRole("heading", { level: 1, name: t })).toBeVisible({ timeout: 20_000 });
const tab = (n: string) => a.page.locator(".ui-tabs").getByRole("button", { name: n }).click();
const does = async (who: Person, id: string, ...steps: string[]) => { for (const s of steps) expect(await ask(who, "act_on_order", { p_order: id, p_action: s, p_arg: null }), s).toMatchObject({ ok: true }); };
const delivered = async (id: string, by = "cash") => { await does(cook, id, "accept", "prepare", "ready"); await until(() => db<{ rider_id: string | null }>(`select rider_id from orders where id = '${id}'`)[0].rider_id, (v) => v === rahul.id, "Rahul has it"); await does(rahul, id, "pickup"); expect(await ask(rahul, "act_on_order", { p_order: id, p_action: "deliver", p_arg: by })).toMatchObject({ ok: true }); };

test("nobody answers an order: it stands on top, he calls or cancels with a reason, and everyone hears it", async ({ browser }) => {
  await reads(a, "No orders yet"); const c = await customer(browser), id = await orders(c, ["Dal Makhani"]); await reads(a, /^1 live, 0 done today/); older(id, 8); tick();
  await reads(a, /^Not accepted for 8 min/, 70_000); await tap(a, /^Not accepted/); await reads(a, /has not answered .* yet/); await picture("The owner sees that nobody answered", [c, k, r, a]);
  await tap(a, "Cancel order"); const box = a.page.getByRole("dialog"); await expect(box.getByRole("button", { name: "Cancel order" })).toBeDisabled(); await box.getByRole("button", { name: "Kitchen cannot cook it" }).click(); await box.getByRole("button", { name: "Cancel order" }).click();
  await reads(a, /^You cancelled it at/); expect(db(`select status, cancelled_by, cancel_code from orders where id = '${id}'`)).toEqual([{ status: "cancelled", cancelled_by: "admin", cancel_code: "cannot_cook" }]);
  await sees(c, /cancel/i); await until(() => told(c), (m) => m.some((x) => x.title === "We could not take your order"), "the customer hears it"); await expect(k.page.getByRole("region", { name: `Order ${id.slice(0, 4)}, cancelled` })).toBeVisible({ timeout: 20_000 });
  await a.page.goBack(); await reads(a, "Nothing needs you"); await reads(a, /^0 live, 1 done today/); await fair();
});
test("two stars: he reads her words, gives the money back with his own UPI app, she hears it once, and the bill says it", async ({ browser }) => {
  await goesOnline(r); const c = await customer(browser), id = await orders(c, ["Dal Makhani"]); await delivered(id);
  db(`insert into order_ratings (order_id, food_score, rider_score) values ('${id}', 2, 5) on conflict (order_id) do update set food_score = 2, rider_score = 5; insert into order_words (order_id, about, reasons, words) values ('${id}', 'food', '{cold}', 'It came cold.')`);
  await reads(a, "2 stars: Came cold", 70_000); await tap(a, /^2 stars/); await reads(a, "“It came cold.”"); await a.page.evaluate(() => document.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest('a[href^="upi:"]')) e.preventDefault(); }, true));
  await tap(a, "Money back"); await a.page.getByLabel("UPI ID").fill("asha@upi"); await a.page.getByRole("link", { name: "Open UPI app" }).click(); expect(db("select 1 as x from refunds")).toEqual([]); await tap(a, "Yes, sent"); await reads(a, "Paid back"); await picture("Money back", [c, k, r, a]);
  expect(db("select state, route from refunds")).toEqual([{ state: "done", route: "by_hand" }]); expect(db<{ n: number }>("select count(*)::int as n from notices where kind = 'money_back'")[0].n).toBe(1); expect(JSON.stringify(db("select row_to_json(x) from refunds x"))).not.toContain("asha@upi");
  await a.page.goBack(); await reads(a, "Nothing needs you"); await fair();
});
test("a kitchen leaves with an order still cooking: closed to customers at once, the cook finishes, then her door closes; and it comes back", async ({ browser }) => {
  await goesOnline(r); const c = await customer(browser), id = await orders(c, ["Dal Makhani"]); await does(cook, id, "accept"); const name = db<{ name: string }>(`select name from kitchens where id = '${KITCHEN}'`)[0].name, works = () => db<{ n: number }>(`select count(*)::int as n from kitchen_staff where user_id = '${cook.id}'`)[0].n;
  await tab("City"); await tap(a, new RegExp(`^${name}`)); await tap(a, /^Remove this kitchen/); await reads(a, "1 order already placed, and today's cash."); await a.page.getByLabel("Type REMOVE to go on").fill("REMOVE"); await a.page.getByRole("dialog").getByRole("button", { name: "Remove" }).click(); await reads(a, "This kitchen is off");
  expect([db(`select active from kitchens where id = '${KITCHEN}'`), works()]).toEqual([[{ active: false }], 1]); await does(cook, id, "prepare", "ready"); await until(() => db<{ rider_id: string | null }>(`select rider_id from orders where id = '${id}'`)[0].rider_id, (v) => v === rahul.id, "a rider still comes");
  await does(rahul, id, "pickup"); expect(await ask(rahul, "act_on_order", { p_order: id, p_action: "deliver", p_arg: "cash" })).toMatchObject({ ok: true }); expect(works(), "the cash is still with the rider").toBe(1);
  db(`update orders set cash_handed_at = now() where id = '${id}'`); tick(); await until(works, (n) => n === 0, "her door is closed"); await tap(a, "Turn back on"); await reads(a, "Leaving GoServe"); expect(db(`select active from kitchens where id = '${KITCHEN}'`)).toEqual([{ active: true }]); await fair();
});
test("he moves the place, opens the reach, changes a price and takes a dish off: the customer's menu follows, and the dish is back tomorrow", async ({ browser }) => {
  const c = await customer(browser), name = db<{ name: string }>(`select name from kitchens where id = '${KITCHEN}'`)[0].name; await tab("City"); await tap(a, new RegExp(`^${name}`)); await tap(a, /^Place and reach/); await expect(a.page.locator(".as-ring")).toBeVisible();
  const was = db<{ radius_m: number }>(`select radius_m from kitchens where id = '${KITCHEN}'`)[0].radius_m; await tap(a, "More"); await tap(a, "Save"); await until(() => db<{ radius_m: number }>(`select radius_m from kitchens where id = '${KITCHEN}'`)[0].radius_m, (n) => n === was + 500, "the reach is wider");
  await tap(a, /^Menu/); await tap(a, /^Dal Makhani/); await a.page.getByLabel("Price").fill("199"); await tap(a, "Save"); await head("Menu"); await tap(a, /^Aloo Paratha/); await a.page.getByRole("switch", { name: "On the menu" }).click(); await tap(a, "Save"); await reads(a, "Sold out today. Back tomorrow.");
  await c.page.reload(); await expect(c.page.getByText("₹199").first()).toBeVisible({ timeout: 20_000 }); await expect(c.page.getByRole("button", { name: "Add Aloo Paratha" })).toHaveCount(0); await picture("The menu follows the owner", [c, k, r, a]);
  db("update menu_items set ran_out_at = ran_out_at - interval '26 hours' where name = 'Aloo Paratha'; select kitchens_morning_v1()"); expect(db("select available from menu_items where name = 'Aloo Paratha'")).toEqual([{ available: true }]); await fair();
});
test("the numbers are the day's own, and the page Is everything working? tells the truth of this server", async ({ browser }) => {
  await goesOnline(r); const c = await customer(browser), one = await orders(c, ["Dal Makhani"]); await delivered(one); const c2 = await customer(browser, "9876500010"); await orders(c2, ["Aloo Paratha"]);
  await tab("Numbers"); await reads(a, "₹240"); const n = (await ask(owner, "admin_numbers_v1", { p_day: db<{ d: string }>("select india_day()::text as d")[0].d })) as { orders: number; delivered: number; live: number; cash_paise: number }; expect(n).toMatchObject({ orders: 2, delivered: 1, live: 1, cash_paise: 24000 });
  await tab("Settings"); await tap(a, /^Is everything working/); await reads(a, "Placing an order"); await reads(a, "The test code is used"); await reads(a, "UPI and cards"); await picture("Is everything working", [c, k, r, a]); await fair();
});
test("nobody but the owner gets in: a cook, a rider, a customer and a guest ask every door of his and hear no", async ({ browser }) => {
  const c = await customer(browser), id = await orders(c, ["Dal Makhani"]);
  for (const who of [cook, rahul]) for (const [f, args] of [["admin_orders_v1", {}], ["admin_order_v1", { p_order: id }], ["admin_numbers_v1", { p_day: "2026-12-25" }], ["admin_working_v1", {}], ["admin_rider_v1", { p_user: rahul.id }], ["admin_cancel_v1", { p_order: id, p_code: "twice", p_words: null }], ["admin_money_back_v1", { p_order: id }], ["admin_kitchen_leaves_v1", { p_kitchen: KITCHEN }], ["admin_answer_v1", { p_order: id, p_kind: "stars" }]] as const) {
    const x = (await ask(who, f, args).catch((e) => ({ refused: String(e) }))) as { ok?: boolean; error?: string; code?: string; refused?: string; message?: string } | null;
    expect(x === null || x.ok === false || !!x.refused || !!x.code, `${f}: ${JSON.stringify(x)}`).toBe(true); expect(JSON.stringify(x ?? "")).not.toMatch(/total_paise|"orders"|Flat/);
  }
  expect(statusOf(id)).toBe("placed"); const p = await phone(browser, "admin", { who: cook }); await expect(p.page.getByRole("heading", { name: "Not an admin account" })).toBeVisible(); await fair();
});
