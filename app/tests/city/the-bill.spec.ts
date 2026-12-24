// The bill against the real server, with all four apps open: a dish runs out under the customer's hand, and he pays in the app. How the bill looks is held by tests/e2e/locked/bill.spec.ts.
import { expect, test, type Page } from "@playwright/test";
import { ask, clean, customer, db, edge, fair, atHisDoor, hook, phone, picture, staff, statusOf, tick, told, until, type Person, type Phone } from "./world";

let cook: Person, rahul: Person, owner: Person, k: Phone, r: Phone, a: Phone;
test.beforeEach(async ({ browser }) => {
  clean(); await edge.set({ reset: true });
  cook = await staff("Sunita", "kitchen"); rahul = await staff("Rahul", "rider"); owner = await staff("Satvik", "admin");
  k = await phone(browser, "kitchen", { who: cook }); r = await phone(browser, "rider", { who: rahul }); a = await phone(browser, "admin", { who: owner });
});
const button = (p: Page, name: string | RegExp) => p.getByRole("button", { name });
const latest = () => db<{ id: string; total_paise: number; method: string; at: string | null }>("select id, total_paise, payment_method as method, paid_at as at from orders order by created_at desc limit 1")[0];
const dishes = (id: string) => db<{ name: string; qty: number }>(`select i->>'name' as name, (i->>'qty')::int as qty from orders, jsonb_array_elements(items) i where id = '${id}' order by 1`);
const books = async () => (await ask(owner, "money_balances_v1") as { paise: number }[]).reduce((x, b) => x + Number(b.paise), 0);
/** The dishes in his bag, the bill open and his door known. */
async function toBill(c: Phone, names: string[]) {
  for (const d of names) await button(c.page, `Add ${d}`).click();
  await button(c.page, /View bill/).click(); await atHisDoor(c); await expect(button(c.page, "Place order ›")).toBeEnabled();
}

test("the cook runs out of a dish while it stands on a bill: the customer is asked, and all four see the order he chose", async ({ browser }) => {
  const c = await customer(browser), p = c.page; await toBill(c, ["Dal Makhani", "Aloo Paratha"]);
  await button(k.page, /^Today/).click(); const plate = k.page.getByRole("switch", { name: "Dal Makhani" }); await plate.click(); await expect(plate).not.toBeChecked(); await expect(k.page.getByText("Sold out today. Back tomorrow.")).toBeVisible();
  await expect(p.getByRole("heading", { name: "Dal Makhani is sold out" })).toBeVisible({ timeout: 15_000 }); await expect(button(p, "Place order ›")).toHaveCount(0);
  await picture("Sold out on the bill", [c, k, r, a]);
  const words = (await button(p, /^Take it out: Dal Makhani/).getAttribute("aria-label"))!, says = Number(words.match(/To pay ₹(\d+)/)![1]) * 100;
  await button(p, /^Take it out: Dal Makhani/).click(); await expect(p.getByTestId("bill-total")).toContainText(`₹${says / 100}`);
  await button(p, "Place order ›").click(); await expect(p.getByRole("heading", { name: "Order placed" })).toBeVisible();
  const o = latest(); expect([o.total_paise, dishes(o.id)], "the money and the food are what the button said").toEqual([says, [{ name: "Aloo Paratha", qty: 1 }]]);
  await button(k.page, /^New/).click(); await expect(button(k.page, `Accept ${o.id.slice(0, 4)}`)).toBeVisible();
  await expect(k.page.getByText("Aloo Paratha").first()).toBeVisible(); await expect(k.page.getByText("Dal Makhani")).toHaveCount(0);
  await expect(a.page.getByText("Live 1")).toBeVisible({ timeout: 45_000 });   // the owner's page asks every 30 seconds until stage 7 gives it the live line
  expect((await until(() => told(k), (m) => m.length > 0, "the kitchen is rung"))[0].body).toBe("1 Aloo Paratha.");
  expect(await told(r), "nothing for the rider yet").toEqual([]); await fair();
});

test("the owner opens paying in the app; the customer pays on the company's page; the kitchen rings after the money, once", async ({ browser }) => {
  for (const w of ["upi", "card"]) expect(await ask(owner, "pay_way_set_v1", { p_way: w, p_on: true })).toMatchObject({ ok: true });
  const c = await customer(browser), p = c.page;
  // The company's own page, played: it shows for which order it stands, and tells our page what the customer did.
  await p.context().route("https://checkout.razorpay.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: `window.Razorpay = function (o) { this.on = () => {}; this.open = () => {
    const d = document.createElement("div"); d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Razorpay"); d.dataset.o = JSON.stringify({ key: o.key, order: o.order_id, amount: o.amount, method: o.prefill.method }); d.style = "position:fixed;inset:0;z-index:99;background:#fff";
    for (const [name, f] of [["I paid", () => o.handler({})], ["Close", () => o.modal.ondismiss()]]) { const b = document.createElement("button"); b.textContent = name; b.onclick = () => { d.remove(); f(); }; d.append(b); }
    document.body.append(d); }; };` }));
  await toBill(c, ["Dal Makhani"]); await button(p, /^Pay using/).click(); await expect(p.getByRole("dialog", { name: "Pay using" })).toBeVisible(); await picture("Ways to pay", [c, k, r, a]);
  await p.getByRole("radio", { name: "Card", exact: false }).first().click(); await button(p, "Place order ›").click();
  const theirs = p.getByRole("dialog", { name: "Razorpay" }); await expect(theirs).toBeVisible({ timeout: 15_000 });
  const o = latest(), said = JSON.parse((await theirs.getAttribute("data-o"))!); expect([said.amount, said.method, said.key, o.method]).toEqual([o.total_paise, "card", "rzp_test_city", "online"]);
  tick(); await new Promise((f) => setTimeout(f, 1200)); expect(await told(k), "nobody cooks for money that is not there").toEqual([]);

  // He closes it: nothing is lost, he may try again.
  await theirs.getByRole("button", { name: "Close" }).click(); await expect(button(p, "Try again")).toBeVisible(); expect(latest().at).toBeNull();
  await button(p, "Try again").click(); await expect(theirs).toBeVisible();
  // He pays: the company's message is lost on the way, his own app's question brings the news.
  await edge.pay(said.order); await theirs.getByRole("button", { name: "I paid" }).click();
  await until(() => latest().at, (at) => at !== null, "the server found the money"); await expect(p.getByText("Paid online")).toBeVisible({ timeout: 15_000 });
  await until(() => told(k), (m) => m.length > 0, "now the kitchen is rung"); await expect(button(k.page, `Accept ${o.id.slice(0, 4)}`)).toBeVisible();
  await hook("payment.captured", await edge.pay(said.order)).catch(() => undefined); tick();   // and if the message comes late after all, nothing happens twice
  expect(new Set((await told(k)).filter((m) => m.kind === "kitchen_ring" && !m.stop).map((m) => m.send)).size).toBe(1);
  expect(statusOf(o.id)).toBe("placed"); expect(await books()).toBe(0); await picture("Paid online", [c, k, r, a]); await fair();
});
