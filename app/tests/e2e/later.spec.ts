// CR-0147, part 7: an order for later, as the customer and the cook meet it. How it looks is held by locked/bill.spec.ts, order.spec.ts and kitchen.spec.ts.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { NINE } from "./screensSteps";
import { menu12 } from "./locked/menu12";

type Net = Awaited<ReturnType<typeof menu12>>;
const asha = { user_id: "u", name: "Asha", phone: "9876543210", address: "Flat 4, Green Park", pin_code: "110016" };
const BUSY = { now: new Date(NINE.getTime() + 5 * 60_000).toISOString(), state: "slow", waiting: 5, riders: 2, hours: { open: true, active: true, opensAt: null, closesAt: null }, booked: {}, nowMin: 45 };
const SLOT = new Date(Math.ceil((NINE.getTime() + 50 * 60_000) / 1_800_000) * 1_800_000).toISOString();   // the first half hour that starts 45 minutes after the offer's time
async function bill(context: BrowserContext, page: Page, change?: (n: Net) => void) {
  await page.clock.install({ time: NINE });
  const net = await menu12(context, page, {}); net.state.payWays = { ok: true, door: ["cash"], online: [] } as never; net.state.customer = asha as never; change?.(net);
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0);
  await page.getByRole("button", { name: "Add Rajma chawal" }).first().click(); await page.getByRole("button", { name: /View bill/ }).click(); await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
  return net;
}
const sent = (net: Net, name: string) => net.calls.rpc.filter((r) => r.name === name).map((r) => r.body as Record<string, unknown>);
const now = (page: Page) => page.getByRole("button", { name: "Now, 45 min" }), later = (page: Page) => page.getByRole("button", { name: "In about 1 hour" });

test("LT1 a calm kitchen, or a server without this part, offers nothing, and the order goes as always", async ({ context, page }) => {
  const net = await bill(context, page); await page.waitForTimeout(600); await expect(page.getByText("The kitchen is busy right now")).toHaveCount(0);
  await page.getByRole("button", { name: /^Place order/ }).click(); await expect.poll(() => net.calls.place.length).toBe(1); expect("deliver_from" in net.calls.place[0].body).toBe(false);
});
test("LT2 a busy kitchen offers a later half hour; nothing is chosen for him, and what he leaves alone is an order for now", async ({ context, page }) => {
  const net = await bill(context, page, (n) => { n.state.answers.later_offer_v1 = BUSY; n.state.answers.save_nudge_line_v1 = "x"; n.state.answers.answer_nudge_line_v1 = true; });
  await expect(now(page)).toHaveAttribute("aria-pressed", "true"); await expect(later(page)).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => sent(net, "save_nudge_line_v1").length).toBe(1); expect(JSON.stringify(sent(net, "save_nudge_line_v1")[0])).not.toMatch(/Asha|9876543210|Green Park/);
  await page.getByRole("button", { name: /^Place order/ }).click(); await expect.poll(() => net.calls.place.length).toBe(1); expect("deliver_from" in net.calls.place[0].body).toBe(false);
  await expect.poll(() => sent(net, "answer_nudge_line_v1")[0]?.p_answer).toBe("took_now");
});
test("LT3 he takes the later time: the order carries the start of that half hour, and the answer is kept", async ({ context, page }) => {
  const net = await bill(context, page, (n) => { n.state.answers.later_offer_v1 = BUSY; n.state.answers.save_nudge_line_v1 = "x"; n.state.answers.answer_nudge_line_v1 = true; n.state.answers.my_later_v1 = SLOT; });
  await later(page).click(); await expect(later(page)).toHaveAttribute("aria-pressed", "true"); await now(page).click(); await later(page).click();
  await page.getByRole("button", { name: /^Place order/ }).click(); await expect.poll(() => net.calls.place.length).toBe(1); expect(net.calls.place[0].body.deliver_from).toBe(SLOT);
  await expect.poll(() => sent(net, "answer_nudge_line_v1")[0]?.p_answer).toBe("took_later"); expect(sent(net, "save_nudge_line_v1").length).toBe(1);
});
test("LT4 the half hour filled up meanwhile: the bill says so, asks again, and is back on now", async ({ context, page }) => {
  const net = await bill(context, page, (n) => { n.state.answers.later_offer_v1 = BUSY; n.state.reply = { status: 422, body: { ok: false, error: "slot_not_open", message: "That time is gone. Look at the bill again." } }; });
  await later(page).click(); const asked = sent(net, "later_offer_v1").length; net.state.answers.later_offer_v1 = { ...BUSY, booked: { [SLOT]: 8 } };
  await page.getByRole("button", { name: /^Place order/ }).click(); await expect(page.getByText("That time is gone. Look at the bill again.")).toBeVisible();
  await expect.poll(() => sent(net, "later_offer_v1").length).toBeGreaterThan(asked); await expect(page.getByRole("button", { name: "In about 90 min" })).toHaveAttribute("aria-pressed", "false"); await expect(now(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
});
