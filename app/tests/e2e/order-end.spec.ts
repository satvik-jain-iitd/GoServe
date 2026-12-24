// CR-0098, 0103, 0141, 0142, 0143: the end of an order when things do not go as drawn. The screens themselves are held to their drawings in tests/e2e/locked/order.spec.ts and you.spec.ts.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { ID, order, setup } from "./helpers";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" };
const NONE = { food: null, rider: null, has_rider: true, rider_name: "Rahul", said: {}, complaint: null, back: null };
async function past(context: BrowserContext, page: Page, more: object = {}, o: { status?: string; phone?: string | null } = {}) {
  const net = await setup(context, page, [{ ...order(o.status ?? "delivered", "2020-01-01T11:00:00Z"), paid_by: "cash", cancelled_by: o.status ? "customer" : null }]);
  net.state.supportPhone = (o.phone === undefined ? "9000000000" : o.phone) as never; net.state.rating = { ...NONE, ...more } as never;
  await page.goto("/customer/"); await page.getByRole("button", { name: "History" }).click(); await page.getByRole("button", { name: /Butter Chicken/ }).first().click(); await expect(page.getByRole("heading", { name: "Your order", exact: true })).toBeVisible();
  return net;
}
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const star = (page: Page, row: string, n: number) => page.getByRole("group", { name: row, exact: true }).getByRole("button", { name: `${n} of 5` }).click();
const foot = (page: Page) => page.locator(".ui-bottom .ui-pair > *");

test("no internet at Next: the sheet stays with everything in it, says so, and the same tap sends it later", async ({ context, page }) => {
  const net = await past(context, page); await star(page, "Food", 4); await star(page, "Rider", 5); net.state.sayDown = true;
  await button(page, "Share feedback").click(); await button(page, "Price").click(); await button(page, "Next").click();
  await expect(page.getByRole("alert")).toHaveText("Could not send. Check your internet and try again."); await expect(button(page, "Price")).toHaveAttribute("aria-pressed", "true");
  net.state.sayDown = false; net.state.said.length = 0; await button(page, "Next").click(); await expect(page.getByText("Rahul, your rider")).toBeVisible();
  expect(net.state.said).toEqual([{ order: ID, about: "food", reasons: ["price"], words: "", dishes: [], photos: [] }]);
});
test("Back goes to the food with what he chose, Close and Escape keep what was sent, and nothing chosen is fine", async ({ context, page }) => {
  await past(context, page); await star(page, "Food", 4); await star(page, "Rider", 5); await button(page, "Share feedback").click();
  await button(page, "Taste").click(); await button(page, "Next").click(); await button(page, "Back").click(); await expect(button(page, "Taste")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Next").click(); await page.keyboard.press("Escape"); await expect(page.getByRole("heading", { name: "Thank you. We read every note." })).toBeVisible(); await expect(foot(page)).toHaveText(["Call support", "Order again"]);
});
test("other stars after the words: the question comes again, with the reasons of the new stars", async ({ context, page }) => {
  const net = await past(context, page, { food: 5, rider: 5, said: { food: { reasons: ["taste", "hot"], words: null, dishes: [], photos: [] } } });
  await expect(page.getByRole("heading", { name: "Thank you. We read every note." })).toBeVisible(); await star(page, "Food", 2); await expect(page.getByRole("heading", { name: "How was it?" })).toBeVisible();
  net.state.complaint = 1001; await button(page, "Share feedback").click(); await expect(page.getByRole("dialog", { name: "Sorry. What went wrong?" })).toBeVisible(); await button(page, "Next").click(); await button(page, "Send").click();
  await expect(page.getByRole("heading", { name: "Sorry about this meal." })).toBeVisible(); await expect(foot(page)).toHaveText(["Order again", "Call support"]);
  expect(net.state.said).toMatchObject([{ about: "food", reasons: [] }, { about: "rider", reasons: [] }]);   // "Taste, Hot and fresh" is no answer to what went wrong
});
test("an order without a rider: one question, one step", async ({ context, page }) => {
  const net = await past(context, page, { has_rider: false }); await star(page, "Food", 5); await button(page, "Share feedback").click(); await expect(page.getByText("1 of 2")).toHaveCount(0); await button(page, "Send").click();
  await expect(page.getByRole("dialog")).toHaveCount(0); expect(net.state.said).toHaveLength(1);
});
test("a photo that does not go up says so and can be tried again; the cross takes it off", async ({ context, page }) => {
  const net = await past(context, page); let up = false;
  await context.route("**/storage/v1/object/order-photos/**", (r) => (up ? r.fulfill({ status: 200, headers: CORS, body: "{}" }) : r.abort("internetdisconnected")));
  await star(page, "Food", 1); await star(page, "Rider", 5); await button(page, "Share feedback").click();
  const pick = () => page.getByLabel("Photo of the food").setInputFiles("public/food/tray.webp");
  await pick(); await expect(page.getByRole("alert")).toHaveText("Could not add the photo. Try again."); up = true; await pick(); await expect(page.getByText("1 photo")).toBeVisible();
  await button(page, "Remove the photo").click(); await expect(button(page, "Add a photo")).toBeVisible(); await pick(); await expect(page.getByText("1 photo")).toBeVisible(); await button(page, "Next").click(); await expect(page.getByText("2 of 2")).toBeVisible();
  expect((net.state.said[0] as { photos: string[] }).photos).toEqual([expect.stringMatching(new RegExp(`^${ID}/[0-9a-f-]{36}\\.jpg$`))]);
});
test("no support number: nothing offers a call, and the way on stays", async ({ context, page }) => {
  await past(context, page, { food: 1, rider: 5, said: { food: { reasons: ["cold"], words: null, dishes: [], photos: [] } }, complaint: 7 }, { phone: null });
  await expect(foot(page)).toHaveText(["Order again"]); await expect(page.getByText("Call support")).toHaveCount(0);
});
test("the money went back by itself: the page does not say it went to a UPI", async ({ context, page }) => {
  await past(context, page, { food: 1, rider: 5, back: { paise: 64000, done: true, to_upi: false } }); await expect(page.getByText("We sent ₹640 back to where you paid from. Sorry about this meal.")).toBeVisible();
});
test("a call in the bar looks like the button beside it: no line under its words", async ({ context, page }) => { await past(context, page); expect(await foot(page).evaluateAll((l) => l.map((e) => getComputedStyle(e).textDecorationLine))).toEqual(["none", "none"]); });
test("money that is only on its way is not called back", async ({ context, page }) => { await past(context, page, { food: 1, rider: 5, back: { paise: 64000, done: false, to_upi: true } }); await expect(page.getByText("Paid back")).toHaveCount(0); await expect(page.getByText("Your money is back.")).toHaveCount(0); });
test("Order again puts the same dishes on the bill", async ({ context, page }) => { await past(context, page, { food: 5, rider: 5, said: { food: { reasons: [], words: null, dishes: [], photos: [] } } }); await button(page, "Order again").click(); await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible(); await expect(page.getByText(/2 × Butter Chicken/)).toBeVisible(); });
test("why cancelled: an answer that was not saved goes back; a saved one stands when he returns", async ({ context, page }) => {
  const net = await past(context, page, { has_rider: false }, { status: "cancelled" }); net.state.sayDown = true; await button(page, "Changed my mind").click();
  await expect(page.getByText("Not saved. Tap again.")).toBeVisible(); await expect(button(page, "Changed my mind")).toHaveAttribute("aria-pressed", "false"); net.state.sayDown = false; await button(page, "Changed my mind").click(); await expect(page.getByText("Noted. Thank you.")).toBeVisible();
  await button(page, "Share feedback").click(); await expect(page.getByRole("dialog", { name: "Help us improve" })).toBeVisible();
});
test("the cancel sheet waits for the server and closes only with its answer", async ({ context, page }) => {
  const net = await setup(context, page, [order("placed")]); await page.goto("/customer/"); let go = () => undefined as void; const gate = new Promise<void>((r) => { go = r; });
  await context.route("**/rest/v1/rpc/cancel_order*", async (r) => { await gate; await r.fulfill({ status: 200, headers: CORS, body: JSON.stringify({ ok: true, order: { ...order("cancelled", "2020-01-01T10:09:00Z"), cancelled_by: "customer" } }) }); });
  await button(page, "Cancel order").click(); await button(page, "Yes, cancel").click(); await page.keyboard.press("Escape"); await page.waitForTimeout(300); await expect(page.getByRole("dialog")).toBeVisible();
  go(); await expect(page.getByRole("dialog")).toHaveCount(0); await expect(page.getByRole("heading", { name: "Why did you cancel?" })).toBeVisible(); expect(net.calls.rpc.length).toBeGreaterThan(0);
});
test("Your data: a choice the server did not take goes back and says so; one it cannot read shows no switch", async ({ context, page }) => {
  const net = await setup(context, page, []); net.state.customer = { user_id: "u", name: "Asha", phone: "9876543210", address: "Flat 4, Green Park", pin_code: "110016" } as never;
  await page.goto("/customer/"); await button(page, /^You/).click(); await button(page, /^Your data/).click(); const s = page.getByRole("switch", { name: /Show my stars/ }); await expect(s).toBeChecked();
  net.state.sayDown = true; await s.click(); await expect(page.getByRole("alert")).toContainText("Could not save."); await expect(s).toBeChecked();
  await page.goBack(); await expect(page.getByRole("dialog", { name: "You", exact: true })).toBeVisible(); await expect(page.getByRole("dialog", { name: "Your data" })).toHaveCount(0);
  await context.route("**/rest/v1/rpc/my_choices_v1*", (r) => r.abort("internetdisconnected")); await button(page, /^Your data/).click(); await expect(page.getByRole("alert")).toContainText("Could not read your choices."); await expect(page.getByRole("dialog", { name: "Your data" }).getByRole("switch")).toHaveCount(0);
});
test("History that cannot read the stars asks nobody to rate again", async ({ context, page }) => {
  await setup(context, page, [order("delivered", "2020-01-01T11:00:00Z")]); await context.route("**/rest/v1/rpc/my_ratings_v1*", (r) => r.abort("internetdisconnected")); await page.goto("/customer/"); await button(page, "History").click(); await expect(button(page, "Order again")).toBeVisible(); await expect(page.getByText("Rate this order")).toHaveCount(0);
});
for (const size of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 390, height: 844 }]) test(`every bar and sheet stays inside a ${size.width} × ${size.height} phone`, async ({ context, page }) => {
  await page.setViewportSize(size); await past(context, page);
  const inside = async () => { for (const b of await page.locator(".ui-bottom .ui-pair > *, .ui-sheet .ui-pair > *, .ui-say-grid button").all()) { const r = (await b.boundingBox())!; expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.width).toBeLessThanOrEqual(size.width); expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), await b.innerText()).toBe(true); } };
  await inside(); await star(page, "Food", 1); await star(page, "Rider", 1); await button(page, "Share feedback").click(); await inside(); const next = (await button(page, "Next").boundingBox())!; expect(next.y + next.height).toBeLessThanOrEqual(size.height); await button(page, "Next").click(); await expect(button(page, "Send")).toBeVisible(); await inside();
});
