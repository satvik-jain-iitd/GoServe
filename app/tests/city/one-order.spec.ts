// One order through all four apps at the same time, from the tap to the money in the kitchen's drawer. After every step: what the server holds, what stands on each screen, and who was told.
import { expect, test } from "@playwright/test";
import { ask, clean, customer, db, edge, fair, orders, phone, picture, sees, staff, statusOf, tap, tick, told, until } from "./world";

test("one order, four apps open, everybody sees the same and is told once", async ({ browser }) => {
  clean(); await edge.set({ reset: true });
  const cook = await staff("Sunita", "kitchen"), rahul = await staff("Rahul", "rider"), owner = await staff("Satvik", "admin");
  const k = await phone(browser, "kitchen", { who: cook }), r = await phone(browser, "rider", { who: rahul }), a = await phone(browser, "admin", { who: owner });
  await r.page.getByRole("button", { name: "Go online" }).click();
  await until(() => db<{ online: boolean }>("select online from riders")[0].online, (v) => v === true, "the rider is online");
  const c = await customer(browser);
  const id = await orders(c, ["Dal Makhani", "Aloo Paratha"], { note: "Less spicy" }), no = id.slice(0, 8), four = id.slice(0, 4);

  // Placed: the kitchen's page and its alert, the owner's list, the customer's own word.
  await expect(k.page.getByRole("button", { name: `Accept ${four}` })).toBeVisible();
  await expect(k.page.getByText("Less spicy")).toBeVisible();
  await expect(a.page.getByText("Live 1")).toBeVisible({ timeout: 45_000 });   // the owner's page asks every 30 seconds until stage 7 gives it the live line
  const ring = (await until(() => told(k), (m) => m.length > 0, "the kitchen is rung"))[0];
  expect(ring).toMatchObject({ kind: "kitchen_ring", level: "ring", title: "New order", body: "1 Aloo Paratha, 1 Dal Makhani.\nNote: Less spicy" });
  expect(JSON.stringify(ring)).not.toMatch(/9876500009|Flat 4|Blue gate/);   // nothing about the person on a locked phone
  expect((await until(() => told(c), (m) => m.length > 0, "the customer is told"))[0]).toMatchObject({ title: "Order placed" });

  const all = [c, k, r, a]; await picture("Order placed", all);

  // The kitchen says yes.
  await k.page.getByRole("button", { name: `Accept ${four}` }).click();
  await until(() => statusOf(id), (s) => s === "accepted", "accepted on the server");
  await sees(c, /Accepted/);
  expect((await until(() => told(k), (m) => m.some((x) => x.stop), "the ring is taken back")).at(-1).stop).toBe(true);
  await until(() => told(c), (m) => m.some((x) => /Accepted$/.test(x.title)), "the customer hears the yes");

  // Cooked and ready: the rider is named and hears it with his app in the pocket.
  await k.page.getByRole("button", { name: "Cooking", exact: true }).click();
  await expect(k.page.getByRole("region", { name: `Order ${four}` })).toContainText(/\d+ min left/);   // the server's own promise, counted down
  await k.page.getByRole("button", { name: `Start ${four}` }).click();
  await until(() => statusOf(id), (s) => s === "preparing", "cooking on the server");
  await k.page.getByRole("button", { name: `Ready ${four}` }).click();
  await until(() => statusOf(id), (s) => s === "ready", "ready on the server");
  expect((await until(() => told(r), (m) => m.length > 0, "the rider is told"))[0]).toMatchObject({ kind: "delivery", title: `New delivery · No. ${id.slice(0, 4)}`, body: "1 packet is ready at the kitchen." });
  await sees(c, /Ready/);
  await until(() => told(c), (m) => m.some((x) => /Food is ready$/.test(x.title)), "the customer hears it is ready");

  await picture("Food is ready", all);

  // On the road, at the door, handed over, paid in cash.
  await r.page.getByRole("button", { name: new RegExp(`^Pick up ${no}`) }).click();
  await until(() => statusOf(id), (s) => s === "out_for_delivery", "on the way on the server");
  await sees(c, /On the way/);
  await until(() => told(c), (m) => m.some((x) => /On the way$/.test(x.title) && x.body === "Rahul is bringing your order."), "the customer hears it is on the way");
  await r.page.getByRole("button", { name: "I am at the door" }).click();
  await r.page.getByRole("button", { name: `Arriving ${no}` }).click();
  const door = (await until(() => told(c), (m) => m.some((x) => x.kind === "door"), "the customer hears he is at the door")).find((x) => x.kind === "door");
  expect(door).toMatchObject({ title: "Rahul is at your door", body: "Keep ₹330 ready." });
  // One tap on the alert, his app closed: the same call the phone's own worker makes, with nothing but the receipt from the message.
  expect(await tap(door, "coming")).toEqual({ ok: true });
  expect(db(`select 1 as x from order_events where order_id = '${id}' and event = 'order.coming'`)).toHaveLength(1);
  await picture("At the door", all);
  await r.page.getByRole("button", { name: "Collect" }).click();
  await r.page.getByRole("button", { name: "Took cash" }).click();
  await until(() => statusOf(id), (s) => s === "delivered", "delivered on the server");
  await expect(c.page.getByText(/Delivered/).first()).toBeVisible();
  await until(() => told(c), (m) => m.some((x) => x.title === "Delivered" && x.level === "silent"), "the card ends without a sound");
  await expect(a.page.getByText("Done 1")).toBeVisible({ timeout: 35_000 });   // his list reads itself every 30 seconds

  await picture("Delivered", all);

  // The cash goes from the rider's pocket into the kitchen's drawer, and the books add up.
  const books = async () => Object.fromEntries((await ask(owner, "money_balances_v1")).map((b: { acct: string; paise: number }) => [b.acct, b.paise]));
  expect(await books()).toEqual({ customer: 0, [`rider:${rahul.id}`]: 33000, sales: -33000 });
  await k.page.getByRole("button", { name: /^Today/ }).click();
  await expect(k.page.getByRole("button", { name: /Cash from Rahul/ })).toContainText("₹330 to hand over");
  await k.page.getByRole("button", { name: /Cash from Rahul/ }).click();
  await k.page.getByRole("dialog").getByRole("button", { name: "I have it" }).click();
  await until(() => db<{ at: string | null }>(`select cash_handed_at as at from orders where id = '${id}'`)[0].at, (v) => v !== null, "the cash is in the drawer");
  const after = await books();
  expect([after[`rider:${rahul.id}`] ?? 0, after.sales, Object.values(after).reduce((x, y) => Number(x) + Number(y), 0)]).toEqual([0, -33000, 0]);

  // Nobody was told twice, nothing rang after the answer, nothing failed on the way, and the owner can read the whole story.
  await fair();
  const story = (await ask(owner, "order_story_v1", { p_order: id })).lines.map((l: { part: string; what: string }) => `${l.part} ${l.what}`);
  for (const step of ["step placed", "alert kitchen_ring", "step accepted", "rider named", "rider signed", "step picked_up", "step arriving", "step coming", "step delivered"]) expect(story, story.join(", ")).toContain(step);
});
