// The rider's day as his locked screens have it (CR-0113 to CR-0123, CR-0154, CR-0185), with the cook, the customer and the owner looking on at the same time.
import { expect, test } from "@playwright/test";
import { ask, clean, customer, db, edge, fair, goesOnline, orders, phone, picture, sees, staff, statusOf, told, until, type Person, type Phone } from "./world";

let cook: Person, rahul: Person, owner: Person, k: Phone, r: Phone, a: Phone;
test.beforeEach(async ({ browser }) => {
  clean(); await edge.set({ reset: true });
  cook = await staff("Sunita", "kitchen"); rahul = await staff("Rahul", "rider"); owner = await staff("Satvik", "admin");
  k = await phone(browser, "kitchen", { who: cook }); r = await phone(browser, "rider", { who: rahul }); a = await phone(browser, "admin", { who: owner });
});
const tap = (p: Phone, name: string | RegExp) => p.page.getByRole("button", { name, exact: typeof name === "string" }).click();
const title = (words: string) => expect(r.page.getByRole("heading", { level: 1, name: words, exact: true })).toBeVisible({ timeout: 35_000 });
const cooked = async (id: string) => { for (const s of ["accept", "prepare", "ready"]) expect(await ask(cook, "act_on_order", { p_order: id, p_action: s, p_arg: null })).toMatchObject({ ok: true }); };
const places = () => db<{ n: number }>(`select count(*)::int as n from rider_pings where user_id = '${rahul.id}'`)[0].n;
const toTheDoor = async (id: string) => { await tap(r, `Pick up ${id.slice(0, 4)}`); await tap(r, "I am at the door"); await tap(r, `Arriving ${id.slice(0, 4)}`); await title("At the door"); };

test("his place: a no sends nothing and leaves him offline; a yes brings the customer the map; offline, it stops at once", async ({ browser }) => {
  await tap(r, "Go online"); const page = r.page.getByRole("dialog", { name: "Your location" });
  await expect(page).toContainText("even when the app is closed or not in use"); await picture("Before the phone asks for his place", [r]);
  await page.getByRole("button", { name: "Not now" }).click(); await expect(r.page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  expect([db<{ online: boolean }>("select online from riders")[0].online, places(), await ask(rahul, "rider_place_yes_v1")]).toEqual([false, 0, false]);
  await goesOnline(r); expect(await ask(rahul, "rider_place_yes_v1")).toBe(true); await until(places, (n) => n > 0, "his place is known");
  const c = await customer(browser), id = await orders(c, ["Dal Makhani"]); await cooked(id); await title("Pick up"); await toTheDoor(id); await sees(c, /At your door|at your door|On the way/);
  await tap(r, "Collect"); await tap(r, "Took cash"); await title("Delivered"); await tap(r, "Done"); await tap(r, "Go offline"); await expect(r.page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  await until(() => db<{ online: boolean }>("select online from riders")[0].online, (v) => v === false, "offline"); const n = places(); await r.page.waitForTimeout(12_000); expect(places(), "a place was sent after he went offline").toBe(n);
  await goesOnline(r, false); await fair();   // asked once, not every morning
});

test("the customer's code at the door: a wrong one hands nothing over, the right one ends it on all four screens", async ({ browser }) => {
  db("update settings set value = 'true' where name = 'drop_code_on'"); await goesOnline(r);
  const c = await customer(browser), id = await orders(c, ["Dal Makhani"]); await cooked(id); await title("Pick up"); await toTheDoor(id);
  const code = db<{ code: string }>(`select drop_code as code from order_codes where order_id = '${id}'`)[0].code, wrong = code === "111111" ? "222222" : "111111";
  await expect(c.page.locator("body")).toContainText(new RegExp(code.split("").join("\\s*")), { timeout: 35_000 }); expect(await r.page.locator("body").innerText()).not.toContain(code); expect(JSON.stringify(await ask(rahul, "order_code_v1", { p_order_id: id }))).not.toContain(code);
  await tap(r, "Collect"); await tap(r, "Took cash"); const box = r.page.getByRole("dialog", { name: "Customer's code" }); await expect(box).toBeVisible(); await picture("The customer's code", [c, k, r, a]);
  await r.page.keyboard.type(wrong); await expect(box.getByRole("alert")).toHaveText("That is not the code for this order. Ask the customer to read it again."); expect(statusOf(id)).toBe("out_for_delivery");
  await r.page.keyboard.type(code); await title("Delivered"); await expect(r.page.getByText("Cash aapke paas ₹240")).toBeVisible(); expect(statusOf(id)).toBe("delivered");
  await expect(c.page.getByText(/Delivered/).first()).toBeVisible(); await expect(a.page.getByText(/, 1 done today$/)).toBeVisible({ timeout: 35_000 }); await fair();
});

test("he could not deliver: the reason is kept for the owner, the customer hears it kindly, nobody owes anything, and the next door is his", async ({ browser }) => {
  await goesOnline(r); const c = await customer(browser), one = await orders(c, ["Dal Makhani"]); await cooked(one); await title("Pick up"); await tap(r, `Pick up ${one.slice(0, 4)}`); await title("On the way");
  await tap(r, "Could not deliver?"); const box = r.page.getByRole("dialog"); await expect(box.getByRole("button", { name: "Not delivered" })).toBeDisabled(); await box.getByRole("button", { name: "Wrong address" }).click(); await picture("Could not deliver", [c, k, r, a]); await box.getByRole("button", { name: "Not delivered" }).click();
  await until(() => statusOf(one), (s) => s === "cancelled", "it is over"); expect(db(`select refuse_code, refuse_note, cancelled_by from orders where id = '${one}'`)).toEqual([{ refuse_code: "wrong_address", refuse_note: null, cancelled_by: "rider" }]);
  await sees(c, /cancel/i); await until(() => told(c), (m) => m.some((x) => x.title === "We cancelled your order" && /^It could not be handed over\./.test(x.body)), "the customer hears it"); expect(JSON.stringify(await told(c))).not.toMatch(/wrong_address|Wrong address/);
  expect(((await ask(owner, "money_balances_v1")) as { paise: number }[]).filter((b) => b.paise !== 0)).toEqual([]); await title("Delivery");
  const c2 = await customer(browser, "9876500010"), two = await orders(c2, ["Aloo Paratha"]); await cooked(two); await title("Pick up"); await expect(r.page.getByText(`No. ${two.slice(0, 4)}`)).toBeVisible(); await fair();
});

test("the owner cancels while he rides to the kitchen, and once while the food is with him: his page says where the food goes", async ({ browser }) => {
  await goesOnline(r); const stop = (id: string) => ask(owner, "act_on_order", { p_order: id, p_action: "cancel", p_arg: "The kitchen has no gas" });
  const c = await customer(browser), one = await orders(c, ["Dal Makhani"]); await cooked(one); await title("Pick up"); expect(await stop(one)).toMatchObject({ ok: true });
  await expect(r.page.getByText("GoServe cancelled this order. Leave the food at the kitchen.")).toBeVisible({ timeout: 35_000 }); await tap(r, "OK"); await title("Delivery");
  const c2 = await customer(browser, "9876500010"), two = await orders(c2, ["Dal Makhani"]); await cooked(two); await title("Pick up"); await tap(r, `Pick up ${two.slice(0, 4)}`); await title("On the way"); expect(await stop(two)).toMatchObject({ ok: true });
  await expect(r.page.getByText("GoServe cancelled this order. Take the food back to the kitchen.")).toBeVisible({ timeout: 35_000 }); await picture("Cancelled on the road", [c2, k, r, a]); await tap(r, "OK"); await r.page.reload(); await title("Delivery"); await fair();
});

test("his stars: nothing on the same day, the next morning without a name, and a low one never with its words", async ({ browser }) => {
  await goesOnline(r); const c = await customer(browser), id = await orders(c, ["Dal Makhani"]); await cooked(id); await title("Pick up"); await toTheDoor(id); await tap(r, "Collect"); await tap(r, "Took cash"); await title("Delivered"); await tap(r, "Done");
  const p = c.page; await p.getByRole("group", { name: "Food", exact: true }).getByRole("button", { name: "4 of 5" }).click(); await p.getByRole("group", { name: "Rider", exact: true }).getByRole("button", { name: "5 of 5" }).click(); await until(() => db("select 1 from order_ratings"), (x) => x.length > 0, "the stars are there");
  await tap(r, "Today"); await expect(r.page.getByTestId("cash")).toContainText("₹240"); expect(await ask(rahul, "rider_said_v1")).toMatchObject({ rider: null });
  db("alter table order_ratings disable trigger user"); db("update order_ratings set updated_at = now() - interval '1 day'"); db("alter table order_ratings enable trigger user");
  await r.page.reload(); await tap(r, "Today"); await tap(r, /What customers said.*You 5\.0/); await expect(r.page.getByRole("heading", { name: "What customers said" })).toBeVisible(); await expect(r.page.getByText("From 1 order with stars")).toBeVisible();
  for (const secret of ["9876500009", "Flat 4", id.slice(0, 4)]) expect(await r.page.locator("body").innerText()).not.toContain(secret); await picture("What customers said about him", [r]); await fair();
});
