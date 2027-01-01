// Stage 8: the alerts that hang on more than one app at once, on the real local server: what was asked for, the test ring, and a server that takes no orders.
import { expect, test } from "@playwright/test";
import { clean, customer, db, edge, fair, KITCHEN, phone, picture, staff, tick, told, until } from "./world";

test("sold out, asked for, back again: told once and only who asked; the cook hears his own bell at Open; the owner hears when no order can come in", async ({ browser }) => {
  test.setTimeout(240_000); clean(); await edge.set({ reset: true });
  const cook = await staff("Sunita", "kitchen"), owner = await staff("Satvik", "admin");
  const k = await phone(browser, "kitchen", { who: cook }), a = await phone(browser, "admin", { who: owner });
  db(`update menu_items set available = false where kitchen_id = '${KITCHEN}' and name = 'Aloo Paratha'`);
  const c = await customer(browser), other = await customer(browser, "9876500008");

  await c.page.getByRole("button", { name: "Tell me when it is back: Aloo Paratha" }).click();
  await expect(c.page.getByText("We will tell you.")).toBeVisible();
  await until(() => db("select 1 as x from notice_wishes"), (r) => r.length === 1, "the wish is kept");
  db("update notice_wishes set created_at = created_at - interval '1 hour'");   // a dish that went off for a moment tells nobody: the wish must be ten minutes old
  tick(); expect((await told(c)).filter((m) => m.kind === "dish"), "nothing while it is still sold out").toEqual([]);

  // The cook closes, puts the dish on again, and opens: his own phone rings once, all the way over the server.
  await k.page.getByRole("button", { name: "Today", exact: true }).click();
  await k.page.getByRole("button", { name: "Closed", exact: true }).click(); await until(() => db<{ open: boolean }>(`select open from kitchens where id = '${KITCHEN}'`)[0].open, (o) => o === false, "closed");
  db(`update menu_items set available = true where kitchen_id = '${KITCHEN}' and name = 'Aloo Paratha'`);
  tick(); expect((await told(c)).filter((m) => m.kind === "dish"), "nothing while the kitchen is closed").toEqual([]);
  await k.page.getByRole("button", { name: "Open", exact: true }).click();
  expect((await until(() => told(k), (m) => m.some((x) => x.kind === "ring_test"), "the cook's phone rings as a test")).find((x) => x.kind === "ring_test")).toMatchObject({ level: "ring", title: "This phone rings" });

  // The hour of the day is the clock's own rule; it is held by scripts/test_notices.py. Here it is noon.
  db("select notices_wishes(date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' + interval '12 hours')"); tick(); tick();
  expect((await until(() => told(c), (m) => m.some((x) => x.kind === "dish"), "he is told")).filter((x) => x.kind === "dish")).toMatchObject([{ level: "silent", title: "Aloo Paratha is back", body: "You asked us to tell you." }]);
  expect((await told(other)).filter((m) => m.kind === "dish"), "who did not ask hears nothing").toEqual([]);
  expect(db("select 1 as x from notice_wishes")).toEqual([]);

  // The question after a meal is off on the server in the same minute.
  await other.page.getByRole("button", { name: /^You/ }).click(); await other.page.getByRole("switch", { name: "Ask me how it was" }).click();
  await until(() => db<{ is_on: boolean }>("select is_on from notice_choices where purpose = 'how'"), (r) => r.length === 1 && r[0].is_on === false, "off on the server");

  // Three orders in a row fail: the owner hears it once; his look stops the reminder; it works again without a sound.
  for (let i = 0; i < 3; i++) db("insert into run_log (workflow, request_id, status, duration_ms, created_at) values ('fn:orders', gen_random_uuid()::text, 500, 5, clock_timestamp())");
  tick(); const bad = (await until(() => told(a), (m) => m.some((x) => x.kind === "orders_stopped"), "the owner is told")).find((x) => x.kind === "orders_stopped");
  expect(bad).toMatchObject({ level: "sound", title: "Customers cannot order", url: "/admin/?see=working" });
  await a.page.goto(bad.url); await expect(a.page.getByRole("heading", { level: 1, name: /working/i })).toBeVisible();
  await until(() => db("select 1 as x from notices where kind = 'orders_stopped' and next_at is null"), (r) => r.length === 1, "no reminder after his look");
  await picture("Alerts of three apps", [c, k, a]);
  db("insert into run_log (workflow, request_id, status, duration_ms, created_at) values ('fn:orders', gen_random_uuid()::text, 201, 5, clock_timestamp())"); tick();
  expect((await until(() => told(a), (m) => m.some((x) => x.kind === "works_again"), "it works again")).find((x) => x.kind === "works_again")).toMatchObject({ level: "silent", title: "Customers can order again" });
  db("delete from run_log where status = 500 and duration_ms = 5");
  await fair();
});
