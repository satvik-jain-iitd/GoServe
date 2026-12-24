// A day of the kitchen with all four apps open: busy, sold out, a no with its reason, the rider's code, the photo of the day, and what customers said.
import { expect, test } from "@playwright/test";
import { ask, clean, customer, db, edge, fair, KITCHEN, orders, phone, picture, sees, staff, statusOf, told, until, type Person, type Phone } from "./world";

let cook: Person, rahul: Person, owner: Person, k: Phone, r: Phone, a: Phone;
const latest = () => db<{ id: string; promised_at: string; created_at: string; ready_by: string }>("select id, promised_at, created_at, ready_by from orders order by created_at desc limit 1")[0];
test.beforeEach(async ({ browser }) => {
  test.setTimeout(200_000); clean(); await edge.set({ reset: true });
  cook = await staff("Sunita", "kitchen"); rahul = await staff("Rahul", "rider"); owner = await staff("Satvik", "admin");
  k = await phone(browser, "kitchen", { who: cook }); r = await phone(browser, "rider", { who: rahul }); a = await phone(browser, "admin", { who: owner });
});

test("a no with its reason: the customer reads the same words, the dish leaves every menu, and is back in the morning", async ({ browser }) => {
  const c = await customer(browser), id = await orders(c, ["Dal Makhani", "Aloo Paratha"]), no = id.slice(0, 4), other = await customer(browser, "9876500010");
  await until(() => told(k), (m) => m.length > 0, "it rings"); await k.page.getByRole("button", { name: `Decline ${no}` }).click(); const box = k.page.getByRole("dialog");
  await box.getByRole("button", { name: "A dish is sold out" }).click(); await box.getByRole("button", { name: "Dal Makhani" }).click(); const words = "Sorry, Dal Makhani is sold out today, so we cannot make this order."; await expect(box.getByText(words)).toBeVisible();
  await box.getByRole("button", { name: `Decline ${no}` }).click(); await expect(box).toHaveCount(0); await until(() => statusOf(id), (s) => s === "cancelled", "declined on the server");
  await expect(c.page.getByText(words)).toBeVisible({ timeout: 15_000 }); expect(db(`select cancelled_by, cancel_code, cancel_reason from orders where id = '${id}'`)).toEqual([{ cancelled_by: "kitchen", cancel_code: "sold_out", cancel_reason: words }]);
  expect((await until(() => told(k), (m) => m.some((x) => x.stop), "the ring is taken back")).at(-1).stop).toBe(true); await picture("Sold out", [c, k, r, a]);
  await other.page.reload(); await expect(other.page.getByRole("button", { name: "Add Aloo Paratha" })).toBeVisible(); await expect(other.page.getByRole("button", { name: "Add Dal Makhani" })).toHaveCount(0);
  await k.page.getByRole("button", { name: "Today", exact: true }).click(); await expect(k.page.getByText("Sold out today. Back tomorrow.")).toBeVisible();
  db(`update menu_items set ran_out_at = ran_out_at - interval '1 day' where ran_out_at is not null`); db("select public.kitchens_morning_v1()"); await other.page.reload(); await expect(other.page.getByRole("button", { name: "Add Dal Makhani" })).toBeVisible(); await fair();
});

test("busy gives everybody 15 minutes more, closed stops new orders, and the owner and the second phone of the kitchen know it", async ({ browser }) => {
  const c = await customer(browser); const first = await orders(c, ["Dal Makhani"]), calm = latest(); const minutes = (o: { promised_at: string; created_at: string }) => Math.round((Date.parse(o.promised_at) - Date.parse(o.created_at)) / 60_000);
  await k.page.getByRole("button", { name: "Today", exact: true }).click(); await k.page.getByRole("button", { name: "Busy" }).click(); await expect(k.page.getByText("Customers see 15 minutes more, for the next hour.")).toBeVisible();
  const c2 = await customer(browser, "9876500010"); await orders(c2, ["Aloo Paratha"]); expect(minutes(latest()) - minutes(calm)).toBe(15); expect(statusOf(first)).toBe("placed"); await picture("Busy", [c2, k, r, a]);
  await k.page.getByRole("button", { name: "Closed" }).click(); await expect(k.page.getByText("Customers see Closed now. No order comes.")).toBeVisible(); expect(db(`select open, busy_until from kitchens where id = '${KITCHEN}'`)).toEqual([{ open: false, busy_until: null }]);
  const c3 = await customer(browser, "9876500011"); await expect(c3.page.getByText(/closed/i).first()).toBeVisible(); const k2 = await phone(browser, "kitchen", { who: cook }); await expect(k2.page.locator(".ks-state")).toHaveText("Closed");
  await k.page.getByRole("button", { name: "Open", exact: true }).click(); await expect(k.page.getByText("The kitchen is open")).toBeVisible(); await fair();
});

test("the rider reads his code to the cook: a wrong one gives nothing away, the right one sends the food on its way on every screen", async ({ browser }) => {
  db("update settings set value = 'true' where name = 'pickup_code_on'"); await r.page.getByRole("button", { name: "Go online" }).click(); await until(() => db<{ online: boolean }>("select online from riders")[0].online, (v) => v === true, "the rider is online");
  const c = await customer(browser), id = await orders(c, ["Dal Makhani"]), no = id.slice(0, 4);
  await k.page.getByRole("button", { name: `Accept ${no}` }).click(); await k.page.getByRole("button", { name: "Cooking", exact: true }).click(); await k.page.getByRole("button", { name: `Start ${no}` }).click(); await k.page.getByRole("button", { name: `Ready ${no}` }).click(); await until(() => statusOf(id), (s) => s === "ready", "ready");
  const slip = k.page.getByRole("region", { name: `Order ${no}` }); await expect(slip).toContainText(/Rahul is (here|coming|\d+ min away)/, { timeout: 75_000 }); await k.page.getByRole("button", { name: `Enter his code ${no}` }).click();
  const code = (await ask(rahul, "order_code_v1", { p_order_id: id })).pickup_code as string, wrong = code === "111111" ? "222222" : "111111"; await expect(r.page.locator("body")).toContainText(new RegExp(code.split("").join("\\s*")));
  await k.page.keyboard.type(wrong); await expect(k.page.getByRole("alert")).toHaveText("That is not the code for this order. Ask him to read it again."); expect(statusOf(id)).toBe("ready");
  await k.page.keyboard.type(code); await expect(k.page.getByText("Given to Rahul")).toBeVisible(); await until(() => statusOf(id), (s) => s === "out_for_delivery", "on the way"); await sees(c, /On the way/); await expect(slip).toHaveCount(0); await picture("Given to the rider", [c, k, r, a]); await fair();
});

test("the photo of the day opens the menu once the owner said yes; the stars come back to the cook without a name", async ({ browser }) => {
  await k.page.getByRole("button", { name: "Today", exact: true }).click(); const chooser = k.page.waitForEvent("filechooser"); await k.page.getByRole("button", { name: /Photo of today's food/ }).click(); await (await chooser).setFiles("public/food/dal.webp"); await expect(k.page.getByText("Sent. The admin looks at it.")).toBeVisible({ timeout: 15_000 });
  const object = db<{ name: string }>("select name from storage.objects where bucket_id = 'day-photos' order by created_at desc limit 1")[0].name; expect(await ask(owner, "kitchen_photos_waiting_v1")).toEqual([expect.objectContaining({ object })]); expect(await ask(owner, "kitchen_photo_answer_v1", { p_kitchen: KITCHEN, p_object: object, p_use: true })).toMatchObject({ ok: true });
  const c = await customer(browser), id = await orders(c, ["Dal Makhani"]);
  for (const s of ["accepted", "preparing", "ready", "out_for_delivery", "delivered"]) db(`update orders set status = '${s}'${s === "ready" ? `, rider_id = '${rahul.id}'` : s === "delivered" ? ", paid_by = 'cash'" : ""}, updated_at = clock_timestamp() where id = '${id}'`);
  const p = c.page; await p.getByRole("group", { name: "Food", exact: true }).getByRole("button", { name: "2 of 5" }).click(); await p.getByRole("group", { name: "Rider", exact: true }).getByRole("button", { name: "5 of 5" }).click(); await p.getByRole("button", { name: "Share feedback" }).click(); const box = p.getByRole("dialog"); await box.getByRole("button", { name: "Came cold", exact: true }).click(); await box.getByRole("button", { name: "Add a few words" }).click(); await box.getByLabel("A few words").fill("Cold. Call me on 9876500009."); await box.getByRole("button", { name: /Next|Send/ }).click(); if (await box.getByRole("button", { name: "Send" }).count()) await box.getByRole("button", { name: "Send" }).click();
  await until(() => db("select 1 from order_words"), (x) => x.length > 0, "the words are there");
  await k.page.reload(); await k.page.getByRole("button", { name: "Today", exact: true }).click(); await expect(k.page.getByText("On the menu now")).toBeVisible(); await k.page.getByRole("button", { name: /What customers said.*Food 2\.0.*1 said Came cold/ }).click();
  const page = k.page.getByRole("dialog", { name: "What customers said" }); await expect(page).toContainText("Cold. Call me on …"); await expect(page).not.toContainText("9876500009"); await picture("What customers said", [c, k, r, a]); await fair();
});
