// Story #251, changed 24 Dec 2026: the page gives no file from GitHub any more. A phone warns against such a file, and the code store is not for customers. The new page is on the design board (SCREEN-071).
import { test, expect } from "@playwright/test";

test("S1 the page opens the app in the browser, and asks no other site for anything", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => { if (!r.url().startsWith("http://localhost") && !r.url().startsWith("http://127.0.0.1") && !r.url().startsWith("data:")) outside.push(r.url()); });
  await page.goto("/get/");
  await expect(page.getByRole("heading", { name: "Get the GoServe app" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Order here" })).toHaveAttribute("href", "/customer/");
  await expect(page.getByRole("link")).toHaveCount(1);
  expect(outside).toEqual([]);
});
