// Stage 9: what the four apps learn from each other on one day, on the real local server: the guess of the day, the orders we could not take, why one ended, what was left, and where to open next.
import { expect, test } from "@playwright/test";
import { ask, atHisDoor, clean, customer, db, edge, fair, guest, KITCHEN, orders, phone, picture, placeByCall, staff, statusOf, told, until } from "./world";

const NOIDA = { latitude: 28.6208, longitude: 77.3639 };
test("four weeks tell the kitchen its evening; who we could not serve stands on the owner's map, and hears from us the day a kitchen reaches him", async ({ browser }) => {
  test.setTimeout(300_000); clean(); await edge.set({ reset: true });
  const cook = await staff("Sunita", "kitchen"), owner = await staff("Satvik", "admin"), old = await guest("Meera");
  // Four weeks on this weekday: 6 orders between 8 and 9 in the evening.
  const dish = db<{ id: string }>(`select id from menu_items where kitchen_id = '${KITCHEN}' and name = 'Dal Makhani'`)[0].id;
  db(`insert into orders (kitchen_id, session_id, client_order_key, items, total_paise, address, pin_code, customer_name, customer_phone, status, created_at) select '${KITCHEN}', '${old.id}', 'past-' || w || '-' || i, '[{"menu_item_id": "${dish}", "name": "Dal Makhani", "qty": 2, "price_paise": 20000}]', 42000, 'Flat 9', '110016', 'Meera', '9876500008', 'delivered', ((now() at time zone 'Asia/Kolkata')::date - 7 * w + interval '20 hours 10 minutes') at time zone 'Asia/Kolkata' from generate_series(1, 4) w, generate_series(1, 6) i`);
  db(`update kitchens set opens_at = '00:00', closes_at = '23:59' where id = '${KITCHEN}'`);
  const k = await phone(browser, "kitchen", { who: cook }), a = await phone(browser, "admin", { who: owner });
  await k.page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(k.page.getByText("Till 11:59 pm. Busiest from 8 to 9 pm.")).toBeVisible();

  // One lives too far: he looks, and asks to be told. Another finds the kitchen closed and asks for its opening.
  const far = await customer(browser, "9876500011", NOIDA, true);
  await far.page.getByRole("button", { name: "Turn on alerts" }).click({ timeout: 2000 }).catch(() => undefined);
  await far.page.getByRole("button", { name: "Tell me when you come here" }).click();
  await until(() => db<{ pin: string }>("select pin from area_requests"), (r) => r.length === 1, "his wish is kept");
  const near = await customer(browser);
  db(`update kitchens set open = false where id = '${KITCHEN}'`); await near.page.reload();
  await near.page.getByRole("button", { name: /Tell me when it opens/ }).first().click();
  await until(() => db<{ kind: string; stage: string }>("select kind, stage from lost_demand order by kind, stage"), (r) => r.some((x) => x.kind === "kitchen_closed" && x.stage === "ask") && r.some((x) => x.kind === "not_served" && x.stage === "look"), "both stand in the book");
  expect(JSON.stringify(db("select * from lost_demand")), "no number and no address in it").not.toMatch(/98765|Flat|28\.62/);

  // The kitchen opens. One order goes out, one is refused because a dish ran out.
  db(`update kitchens set open = true where id = '${KITCHEN}'`); await near.page.reload();
  const id = await orders(near, ["Dal Makhani"]);
  for (const s of ["accepted", "preparing", "ready", "out_for_delivery", "delivered"]) db(`update orders set status = '${s}' where id = '${id}'`);
  expect((await placeByCall(old, "Aloo Paratha")).status).toBe(201); const two = db<{ id: string }>("select id from orders order by created_at desc limit 1")[0].id;
  db(`update orders set status = 'cancelled', cancelled_by = 'kitchen', cancel_code = 'sold_out', cancel_reason = 'A dish was sold out' where id = '${two}'`);
  expect(statusOf(two)).toBe("cancelled");

  // The evening is over: the kitchen counts, and corrects itself.
  await k.page.reload(); await k.page.getByRole("button", { name: "Today", exact: true }).click();
  await k.page.getByRole("button", { name: "Closed", exact: true }).click();
  await k.page.getByRole("button", { name: /Count what is left/ }).click();
  const page = k.page.getByRole("dialog", { name: "What is left?" });
  await page.getByRole("button", { name: "More, left of Dal Makhani" }).click(); await page.getByRole("button", { name: "More, left of Dal Makhani" }).click();
  await page.getByRole("button", { name: "Save" }).click(); await expect(page.getByRole("alert")).toHaveText("Say where the plates go.");
  await page.getByRole("button", { name: "Staff eat it" }).click(); await page.getByRole("button", { name: "Save" }).click();
  await expect(k.page.getByRole("button", { name: /2 plates left/ })).toContainText("staff eat them");
  expect(db("select cooked, left_over, went from dish_day_counts")).toEqual([{ cooked: 3, left_over: 2, went: "staff_meal" }]);

  // The owner reads it all in one place.
  await a.page.getByRole("button", { name: "Numbers" }).click();
  await expect(a.page.getByRole("button", { name: /2 orders we could not take/ })).toContainText("1 too far · 1 sold out");   // the order the kitchen refused counts too; who waited for the opening ordered soon after: not lost
  await expect(a.page.getByText("Food left over")).toBeVisible();
  await a.page.getByRole("button", { name: /could not take/ }).click();
  await expect(a.page.getByText("Too far from a kitchen")).toBeVisible();
  await picture("One day of learning", [far, near, k, a]);

  // A shop he could rent, near the one who waits.
  await a.page.getByRole("button", { name: "Add a place" }).click();
  await a.page.getByLabel("Name").fill("Shop in Sector 62"); await a.page.getByLabel("Rent for a month").fill("28000"); await a.page.getByRole("button", { name: "Save" }).click();
  await until(() => db<{ rent_paise: number }>("select rent_paise from candidate_places"), (r) => r.length === 1 && r[0].rent_paise === 2_800_000, "the place is kept");
  db(`update candidate_places set lat = ${NOIDA.latitude}, lng = ${NOIDA.longitude}`);   // a map is hard to move by hand in a test
  await a.page.reload(); await a.page.getByRole("button", { name: "Numbers" }).click(); await a.page.getByRole("button", { name: /could not take/ }).click(); await a.page.getByRole("button", { name: /^Shop in Sector 62/ }).click();
  await expect(a.page.getByText("1 person tapped Tell me")).toBeVisible(); await expect(a.page.getByRole("button", { name: /We deliver there now/ })).toHaveCount(0);

  // The day a kitchen reaches him, one button tells him, and nobody else.
  const pin = db<{ pin: string }>("select pin from area_requests")[0].pin;
  db(`update kitchens set pin_codes = pin_codes || '${pin}'::text, open = true where id = '${KITCHEN}'`);
  await a.page.reload(); await a.page.getByRole("button", { name: "Numbers" }).click(); await a.page.getByRole("button", { name: /could not take/ }).click(); await a.page.getByRole("button", { name: /^Shop in Sector 62/ }).click();
  await a.page.getByRole("button", { name: /We deliver there now/ }).click();
  const sheet = a.page.getByRole("dialog"); await sheet.getByLabel("The place, as people call it").fill("Sector 62"); await expect(sheet.getByRole("heading", { name: "We deliver in Sector 62 now" })).toBeVisible(); await sheet.getByRole("button", { name: "Send" }).click();
  await expect(sheet).toHaveCount(0);
  db("select notices_area(date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' + interval '12 hours')");
  await until(() => db("select 1 as x from notices where kind = 'area'"), (r) => r.length === 1, "he is told");
  expect((await told(near)).filter((m) => m.kind === "area")).toEqual([]);

  // Nobody but the owner reads any of it.
  for (const who of [cook, old]) for (const name of ["admin_missed_v1", "admin_next_v1"]) expect((await ask(who, name, name === "admin_missed_v1" ? { p_from: "2026-01-01", p_to: "2026-01-02" } : {})).lines).toBeUndefined();
  await fair();
});

test("the photo of the packed food goes from the kitchen's camera to the customer's own order, to nobody else, and its file goes when its month is over", async ({ browser }) => {
  test.setTimeout(240_000); clean(); await edge.set({ reset: true });
  const cook = await staff("Sunita", "kitchen"), owner = await staff("Satvik", "admin"), stranger = await guest("Meera"); db(`delete from params where key like 'pack_photo_mode:%'`); db("truncate order_photos, photo_leavings");
  expect((await ask(owner, "set_pack_photo_mode_v1", { p_kitchen: KITCHEN, p_mode: "ask", p_yes_note: null })).ok).toBe(true);
  const k = await phone(browser, "kitchen", { who: cook }), c = await customer(browser), id = await orders(c, ["Dal Makhani"]);
  await k.page.getByRole("button", { name: /^Accept/ }).click(); await k.page.getByRole("button", { name: "Cooking", exact: true }).click(); await k.page.getByRole("button", { name: /^Start/ }).click(); await k.page.getByRole("button", { name: /^Ready/ }).click();
  const sheet = k.page.getByRole("dialog", { name: "Photo of the packed food" }); await expect(sheet).toBeVisible(); expect(statusOf(id), "Ready does not wait for the photo").toBe("ready");
  await sheet.locator("input[type=file]").setInputFiles("public/food/tray.webp"); await expect(sheet).toHaveCount(0);
  const { path } = db<{ path: string }>("select path from order_photos where path is not null")[0];
  await c.page.reload(); await expect(c.page.getByText("Your food, packed")).toBeVisible(); await expect.poll(() => c.page.locator(".ui-packed img").evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(100);
  await picture("The packed food", [k, c]);
  expect(await ask(stranger, "my_pack_photo_v1", { p_order: id })).toBeNull();
  expect((await fetch(`http://localhost:54321/storage/v1/object/authenticated/pack/${path}`, { headers: { apikey: "x", authorization: `Bearer ${(stranger.session as { access_token: string }).access_token}` } })).ok, "a stranger opens no photo").toBe(false);
  db("update order_photos set taken_at = now() - interval '31 days'"); db("select ai_pack_prune()"); db("select money_tend_v1()");
  await until(() => db(`select 1 as x from storage.objects where bucket_id = 'pack' and name = '${path}'`), (r) => r.length === 0, "the file is gone too"); expect(db("select 1 as x from photo_leavings")).toEqual([]);
  db(`delete from params where key like 'pack_photo_mode:%'`); await fair();
});

test("the kitchen writes down what it buys, counts its store, buys, and the list knows it on the other phone too", async ({ browser }) => {
  test.setTimeout(240_000); clean(); await edge.set({ reset: true }); db("truncate kitchen_purchases, kitchen_stock_counts, kitchen_items, kitchen_vendors");
  const cook = await staff("Sunita", "kitchen"), stranger = await guest("Meera"), k = await phone(browser, "kitchen", { who: cook }), k2 = await phone(browser, "kitchen", { who: cook });
  const open = async (p: typeof k) => { await p.page.getByRole("button", { name: "Today", exact: true }).click(); await p.page.getByRole("button", { name: /^Tomorrow's shopping/ }).click(); };
  await open(k); const add = k.page.getByRole("dialog", { name: "Add one", exact: true });
  await k.page.getByRole("button", { name: "Add the first one" }).click(); await add.getByLabel("What is it?").fill("Rice"); await add.getByLabel("Shop").fill("Sharma Kirana"); await add.getByRole("button", { name: "Save" }).click(); await expect(k.page.getByText("1 thing from 1 shop")).toBeVisible();
  await k.page.getByRole("button", { name: "Add one" }).click(); await add.getByLabel("What is it?").fill("Curd"); await add.getByRole("button", { name: "g", exact: true }).click(); await add.getByLabel("One pack is").fill("500"); await add.getByRole("button", { name: "Save" }).click(); await expect(k.page.getByText("2 things from 1 shop")).toBeVisible();
  await k.page.getByRole("button", { name: "Count the store", exact: true }).click(); await k.page.getByLabel("Curd, in kg").fill("0.5"); await k.page.getByRole("dialog", { name: "Count the store" }).getByRole("button", { name: "Save" }).click();
  await until(() => db<{ item: string; amount: number }>("select item, amount::float8 as amount from kitchen_stock_counts order by item"), (r) => JSON.stringify(r.map((x) => [x.item, x.amount])) === '[["Curd",0.5],["Rice",0]]', "the count is kept");
  // It bought 3 kg of rice on each of the last seven days: now the list can say how much.
  db(`insert into kitchen_purchases (kitchen_id, vendor_id, item, amount, unit, paid_paise, bought_at, typed_by) select '${KITCHEN}', (select id from kitchen_vendors), 'Rice', 3, 'kg', 19500, now() - d * interval '1 day', '${cook.id}' from generate_series(1, 7) d`);
  await open(k2); const list = k2.page.getByRole("dialog", { name: "Tomorrow's shopping" }); await expect(list.getByRole("button", { name: /^Rice/ })).toContainText(/\d+ kg/); await expect(list.getByText("0.5 kg in the store").or(list.getByText("500 g in the store"))).toBeVisible();
  await list.getByRole("button", { name: /^Rice/ }).click(); await k2.page.getByLabel("Paid").fill("520"); await picture("Tomorrow's shopping", [k, k2]); await k2.page.getByRole("button", { name: "Bought", exact: true }).click(); await expect(list.getByText("Bought, ₹520")).toBeVisible();
  expect(db("select paid_paise from kitchen_purchases where bought_at > now() - interval '5 minutes'")).toEqual([{ paid_paise: 52000 }]);
  await k.page.reload(); await open(k); await expect(k.page.getByText("Bought, ₹520")).toBeVisible();
  // Nobody else reads it or writes it.
  expect(JSON.stringify(await ask(stranger, "kitchen_buy_v1", { p_kitchen: KITCHEN }))).not.toContain("Rice");
  expect((await ask(stranger, "kitchen_item_save_v1", { p_kitchen: KITCHEN, p_item: "x", p_unit: "kg", p_pack: 1, p_shop: "x" })).ok).toBe(false);
  db("truncate kitchen_purchases, kitchen_stock_counts, kitchen_items, kitchen_vendors"); await fair();
});

test("a busy kitchen offers a later half hour: the order is held for that time, the cook reads when to start, the customer reads the minutes he asked for", async ({ browser }) => {
  const india = (Date.now() / 60_000 + 330) % 1440;
  test.skip(india > 22 * 60 + 25 || india < 5, "no later half hour is left before midnight in India");
  test.setTimeout(240_000); clean(); await edge.set({ reset: true });
  const cook = await staff("Sunita", "kitchen"), stranger = await guest("Meera"); db(`update kitchens set open = true, opens_at = null, closes_at = null, busy_until = null where id = '${KITCHEN}'`);
  const k = await phone(browser, "kitchen", { who: cook }), c = await customer(browser);
  // A calm kitchen: the bill offers nothing.
  await c.page.getByRole("button", { name: "Add Dal Makhani" }).click(); await c.page.getByRole("button", { name: /View bill/ }).click(); await expect(c.page.getByRole("heading", { name: "Your bill" })).toBeVisible();
  await c.page.waitForTimeout(1500); await expect(c.page.getByText("The kitchen is busy right now")).toHaveCount(0);
  // The cook taps Busy. The bill, opened again, offers now with 15 minutes more, or a later half hour.
  await k.page.getByRole("button", { name: "Today", exact: true }).click(); await k.page.getByRole("button", { name: "Busy", exact: true }).click();
  await until(() => db<{ b: boolean }>(`select busy_until > now() as b from kitchens where id = '${KITCHEN}'`), (r) => r[0]?.b === true, "the kitchen is busy");
  await c.page.getByRole("button", { name: "Back" }).first().click(); await c.page.getByRole("button", { name: /View bill/ }).click();
  await expect(c.page.getByRole("button", { name: "Now, 60 min" })).toHaveAttribute("aria-pressed", "true");
  await atHisDoor(c); await c.page.getByRole("button", { name: /^In about / }).click(); await c.page.getByRole("button", { name: /Place order/ }).click(); await expect(c.page.getByRole("heading", { name: "Order placed" })).toBeVisible();
  const o = db<{ id: string; ahead: number; promise: number; ready: boolean }>("select id, round(extract(epoch from deliver_from - now()) / 60) as ahead, round(extract(epoch from promised_at - deliver_from) / 60) as promise, ready_by <= deliver_from as ready from orders order by created_at desc limit 1")[0];
  expect([o.ahead >= 30 && o.ahead <= 90, o.promise, o.ready]).toEqual([true, 30, true]);
  expect(db("select chose ->> 'shown' as shown, outcome ->> 'answer' as answer from decision_lines where kind = 'nudge'")).toEqual([{ shown: "true", answer: "took_later" }]);
  // The cook hears of it at once, reads for when it is, and when to start.
  await k.page.locator(".ui-tabs").getByRole("button", { name: /^New/ }).click(); const slip = k.page.getByRole("region", { name: /^Order / });
  await expect(slip.getByText(/^For \d+:\d\d (am|pm)$/)).toBeVisible(); await expect(slip.getByText(/^Start at \d+:\d\d (am|pm)\. The rider comes then\.$/)).toBeVisible();
  await k.page.getByRole("button", { name: /^Accept/ }).click(); await until(() => [statusOf(o.id)], (r) => r[0] === "accepted", "accepted");
  // The customer reads the minutes to his time, not the minutes of an order for now.
  await expect(c.page.getByText("As you asked")).toBeVisible();
  const eta = db<{ eta_lo_min: number; eta_late: boolean }>(`select eta_lo_min, eta_late from order_tracking where order_id = '${o.id}'`)[0];
  expect([eta.eta_lo_min >= 28, eta.eta_late]).toEqual([true, false]);
  await picture("An order for later", [c, k]);
  // No rider is looked for before the food is ready; then, as for every order.
  expect(db(`select rider_id from orders where id = '${o.id}'`)).toEqual([{ rider_id: null }]);
  expect(await ask(stranger, "my_later_v1", { p_order: o.id })).toBeNull();
  db(`update kitchens set busy_until = null, opens_at = '00:00', closes_at = '23:59' where id = '${KITCHEN}'`); await fair();
});
