// Story 1668 layer B (owner frame hc-customer-onway, 20 Nov 2026): on the way, the customer sees a Delivery code box when the server answers order_code_v1 with a drop code.
// No code (switch off, any other answer, a failed or slow read): no box, no error text, the screen as today. The rpc is mocked here.
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { order, setup } from "./helpers";

const KITCHEN = [{ id: "k-1", name: "Hauz Khas Kitchen", address: null, phone: "9876543210", pin_codes: ["110016"], open: true, active: true, opens_at: null, closes_at: null }];
const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }];
const box = (page: Page) => page.getByTestId("delivery-code");
type Answer = { status: number; body: unknown; delayMs?: number };

async function open(context: BrowserContext, page: Page, status: string, answer: { current: Answer }) {
  const net = await setup(context, page, [order(status)]);
  net.state.kitchens = KITCHEN;
  net.state.riderCard = { name: "Ravi", phone: "9876500000" };
  const reads: string[] = [];
  await context.route("**/rest/v1/rpc/order_code_v1*", async (route) => {
    reads.push(route.request().postData() ?? "");
    if (answer.current.delayMs) await new Promise((r) => setTimeout(r, answer.current.delayMs));
    await route.fulfill({ status: answer.current.status, contentType: "application/json", body: JSON.stringify(answer.current.body) }).catch(() => {});
  });
  await page.goto("/customer/");
  await expect(page.getByRole("region", { name: /^Order/ }).first()).toBeVisible();
  return { net, reads };
}
const OK: Answer = { status: 200, body: { ok: true, role: "customer", drop_code: "472901" } };
const NONE: Answer = { status: 200, body: { ok: false, error: "no_code", message: "No code for you on this order." } };

// Story 1942: six digits sit on one line inside their box (the box is the card with the label and the digits), at 360 and 390 px.
for (const width of [360, 390]) {
  test(`1942 six digits sit on one line inside their box at ${width} px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(context, page, "out_for_delivery", { current: OK });
    const digits = box(page).locator(".ui-dropcode-digits");
    await expect(digits).toHaveText(/^\d{6}$/);
    const d = (await digits.boundingBox())!, b = (await box(page).boundingBox())!;
    const lh = await digits.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.5);
    expect(d.height).toBeLessThanOrEqual(lh * 1.3);                                // one line, never wrapped
    expect(d.x).toBeGreaterThanOrEqual(b.x);
    expect(d.x + d.width).toBeLessThanOrEqual(b.x + b.width);                      // inside the box
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
