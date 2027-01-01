// Stage 10 on the iPhone's engine: the small pages are plain pages with their own script and rules, so Safari must read them too (CR-0152, CR-0155).
import { test, expect } from "@playwright/test";

test("SPW1 an iPhone that opens Get GoServe sees the three taps, with no fault", async ({ page }) => {
  const bad: string[] = []; page.on("console", (m) => { if (m.type() === "error") bad.push(m.text()); }); page.on("pageerror", (e) => bad.push(String(e)));
  await page.goto("/get/");
  await expect(page.locator("html")).toHaveAttribute("data-kind", "ios");
  await expect(page.getByRole("heading", { level: 1, name: "GoServe on your iPhone" })).toBeVisible();
  for (const w of ["Tap the three dots", "Add to Home Screen", "Tap Add"]) await expect(page.getByText(w, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Order here" })).toBeInViewport();
  await expect(page.getByRole("link", { name: "Google Play" })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(bad).toEqual([]);
});

test("SPW2 Privacy scrolls inside its page, shows See below, and reaches the row The full text", async ({ page }) => {
  await page.goto("/privacy/");
  await expect(page.getByRole("heading", { level: 1, name: "Privacy", exact: true })).toBeVisible();
  await expect(page.getByText("See below")).toBeVisible();
  await page.locator(".sp-s").evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect(page.getByText("See below")).toBeHidden();
  await expect(page.getByRole("link", { name: "The full text" })).toBeInViewport();
  expect(await page.evaluate(() => [scrollY, document.documentElement.scrollHeight <= innerHeight + 1])).toEqual([0, true]);   // the page itself never scrolls: the head stays
});

test("SPW3 the bare address opens the customer app", async ({ page }) => {
  await page.goto("/?a=1");
  await expect(page).toHaveURL(/\/customer\/\?a=1$/);
});
