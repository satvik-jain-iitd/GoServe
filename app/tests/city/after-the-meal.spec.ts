// What happens after the food is there, with all four apps open: the stars, the words, the photo, the complaint's number, why somebody cancelled, his two choices, and what is left when he deletes his account.
import { expect, test } from "@playwright/test";
import { ask, clean, customer, db, edge, fair, KEYS, orders, phone, picture, staff, statusOf, tick, until } from "./world";

test("a bad meal is told with a photo, a person can read it, and nobody else; then he goes and takes it with him", async ({ browser }) => {
  test.setTimeout(240_000);
  clean(); await edge.set({ reset: true });
  const cook = await staff("Sunita", "kitchen"), rahul = await staff("Rahul", "rider"), owner = await staff("Satvik", "admin");
  const k = await phone(browser, "kitchen", { who: cook }), r = await phone(browser, "rider", { who: rahul }), a = await phone(browser, "admin", { who: owner });
  const c = await customer(browser), id = await orders(c, ["Dal Makhani", "Aloo Paratha"]);
  // the road itself is told in one-order.spec.ts: here the food is simply there
  for (const s of ["accepted", "preparing", "ready", "out_for_delivery", "delivered"]) db(`update orders set status = '${s}'${s === "ready" ? `, rider_id = '${rahul.id}'` : s === "delivered" ? ", paid_by = 'cash'" : ""}, updated_at = clock_timestamp() where id = '${id}'`);
  await until(() => statusOf(id), (s) => s === "delivered", "delivered");
  const p = c.page, share = p.getByRole("button", { name: "Share feedback" });
  await expect(p.getByRole("heading", { name: "How was it?" })).toBeVisible({ timeout: 20_000 }); await expect(share).toBeDisabled();
  await p.getByRole("group", { name: "Food", exact: true }).getByRole("button", { name: "2 of 5" }).click(); await p.getByRole("group", { name: "Rider", exact: true }).getByRole("button", { name: "5 of 5" }).click();
  await until(() => db(`select food_score, rider_score from order_ratings where order_id = '${id}'`), (x) => JSON.stringify(x) === JSON.stringify([{ food_score: 2, rider_score: 5 }]), "both stars are saved");
  await share.click(); const box = p.getByRole("dialog");
  for (const w of ["Came cold", "Dal Makhani"]) await box.getByRole("button", { name: w, exact: true }).click();
  await p.getByLabel("Photo of the food").setInputFiles("public/food/tray.webp"); await expect(box.getByText("1 photo")).toBeVisible({ timeout: 15_000 });
  await box.getByRole("button", { name: "Add a few words" }).click(); await box.getByLabel("A few words").fill("It was cold."); await box.getByRole("button", { name: "Next" }).click();
  await expect(box.getByText("Rahul, your rider")).toBeVisible(); await box.getByRole("button", { name: "On time" }).click(); await box.getByRole("button", { name: "Send" }).click();
  await expect(p.getByRole("heading", { name: "Sorry about this meal." })).toBeVisible(); await picture("Sorry about this meal", [c, k, r, a]);
  const said = db<{ about: string; reasons: string[]; words: string | null; photos: string[]; dishes: string[] }>(`select about, reasons, words, photos, dishes from order_words where order_id = '${id}' order by about`);
  expect(said).toMatchObject([{ about: "food", reasons: ["cold"], words: "It was cold." }, { about: "rider", reasons: ["on_time"], words: null }]); expect([said[0].photos.length, said[0].dishes.length]).toEqual([1, 1]);
  expect(db("select state from complaints")).toEqual([{ state: "open" }]);
  // the photo: the owner opens it, the cook and the rider do not, and there is no address that opens it for everybody
  const get = async (who: { session: Record<string, unknown> } | null) => (await fetch(`http://localhost:54321/storage/v1/object/${who ? "authenticated" : "public"}/order-photos/${said[0].photos[0]}`, { headers: { apikey: KEYS.anon, authorization: `Bearer ${who ? String((who.session as { access_token: string }).access_token) : KEYS.anon}` } })).status;
  expect([await get(owner), (await get(cook)) >= 400, (await get(rahul)) >= 400, (await get(null)) >= 400]).toEqual([200, true, true, true]);
  // the owner sent it back by hand: the page says so the next time it is opened
  db(`insert into refunds (source, order_id, route, amount_paise, why, state) select 'door:${id}', '${id}', 'by_hand', total_paise, 'cold food', 'done' from orders where id = '${id}'`);
  await p.reload(); await p.getByRole("button", { name: "History" }).click(); await expect(p.locator(".ui-order-stars")).toContainText("Food"); await p.getByRole("button", { name: /Dal Makhani/ }).first().click();
  await expect(p.getByRole("heading", { name: "Your money is back." })).toBeVisible(); await expect(p.getByText("Paid back")).toBeVisible();
  // his two choices
  await p.getByRole("button", { name: "Back to History" }).click(); await p.getByRole("button", { name: "Delivery" }).click(); await p.getByRole("button", { name: /^You/ }).click(); await p.getByRole("button", { name: /^Your data/ }).click();
  await p.getByRole("switch", { name: /Learn from/ }).click(); await until(() => db("select purpose, given from consent_lines"), (x) => JSON.stringify(x) === JSON.stringify([{ purpose: "P4", given: false }]), "the choice is kept");
  // he goes: his words and the photo go too, the stars and the open complaint stay without a name
  await p.getByRole("dialog", { name: "Your data" }).getByRole("button", { name: "Back" }).click(); await p.getByRole("button", { name: "Delete my account" }).click(); await p.getByRole("button", { name: "Delete", exact: true }).click();
  await until(() => db("select 1 from order_words"), (x) => x.length === 0, "his words are gone");
  await until(() => { tick(); return db("select 1 from storage.objects where bucket_id = 'order-photos'"); }, (x) => x.length === 0, "the photo is gone", 40_000);
  await until(() => db("select 1 from photo_leavings"), (x) => x.length === 0, "nothing is left to remove");
  expect([db("select food_score from order_ratings"), db("select state from complaints"), db(`select address from orders where id = '${id}'`), db("select 1 from consent_lines")]).toEqual([[{ food_score: 2 }], [{ state: "open" }], [{ address: "[deleted]" }], []]);
  await fair();
});

test("why he cancelled is asked once and can be changed; the owner can read it", async ({ browser }) => {
  clean(); await edge.set({ reset: true }); await staff("Sunita", "kitchen"); const owner = await staff("Satvik", "admin");
  const c = await customer(browser), id = await orders(c, ["Dal Makhani"]), p = c.page;
  await p.getByRole("button", { name: "Cancel order" }).click(); await expect(p.getByText("Cooking has not started. You pay nothing.")).toBeVisible(); await p.getByRole("button", { name: "Yes, cancel" }).click();
  await expect(p.getByRole("heading", { name: "Why did you cancel?" })).toBeVisible({ timeout: 15_000 });
  await p.getByRole("button", { name: "It takes too long" }).click(); await expect(p.getByText("Noted. Thank you.")).toBeVisible(); await p.getByRole("button", { name: "Changed my mind" }).click();
  await until(() => db(`select reasons from order_words where order_id = '${id}'`), (x) => JSON.stringify(x) === JSON.stringify([{ reasons: ["changed_mind"] }]), "the last answer counts");
  expect(await ask(owner, "order_story_v1", { p_order: id })).toMatchObject({ lines: expect.any(Array) }); await fair();
});
