// Story #2003 (epic #2002, owner 7 Dec 2026): "Share feedback" on a finished order is a link to the owner's Google Form with the order number filled.
// It opens outside the app (a new tab on the web; the Play app sends any other host outside). The bug-report sheet is no longer reached from an order.
import { test, expect, type Page } from "@playwright/test";
import { order, setup } from "./helpers";

const NO = "0f0f0f0f";   // the order's short number, as on the slip
const share = (page: Page) => page.locator(".ui-bottom").getByRole("link", { name: "Share feedback" });

async function open(context: Parameters<typeof setup>[0], page: Page, o: object) {
  const net = await setup(context, page, [o]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.getByRole("heading", { name: "Your order", exact: true })).toBeVisible();
  return net;
}

test("AC-1 and AC-2 a delivered order from History: Share feedback is the form link with the order number, in a new tab", async ({ page, context }) => {
  await open(context, page, { ...order("delivered", "2020-01-01T11:00:00Z"), paid_by: "cash" });
  const href = await share(page).getAttribute("href");
  expect(href).toMatch(/^https:\/\/docs\.google\.com\/forms\/d\/e\//);
  expect(new URL(href!).searchParams.get("entry.743334366")).toBe(NO);
  await expect(share(page)).toHaveAttribute("target", "_blank");
  await expect(share(page)).toHaveAttribute("rel", /noopener/);
});

test("AC-2 a cancelled order has the same link", async ({ page, context }) => {
  await open(context, page, { ...order("cancelled", "2020-01-01T11:00:00Z"), cancelled_by: "customer" });
  expect(new URL((await share(page).getAttribute("href"))!).searchParams.get("entry.743334366")).toBe(NO);
});

test("the bug-report sheet does not open from an order page any more", async ({ page, context }) => {
  await open(context, page, { ...order("delivered", "2020-01-01T11:00:00Z"), paid_by: "cash" });
  const tab = context.waitForEvent("page");
  await share(page).click();
  await (await tab).close();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
