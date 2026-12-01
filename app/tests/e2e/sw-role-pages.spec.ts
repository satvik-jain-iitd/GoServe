import { test, expect, type Page } from "@playwright/test";

// Story 1842: the Android app opens /customer/?fcm_token=... The service worker fell back to the story page for any address with a query.
// Role pages carry their own manifest link; the story page has none. That tells the two apart.
const manifestOf = (page: Page) => page.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute("href") ?? null);

async function withWorker(page: Page) {
  await page.goto("/customer/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();   // the worker now controls the page
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

for (const role of ["customer", "kitchen", "rider", "admin"]) {
  test(`story 1842 /${role}/?fcm_token=abc opens the ${role} app, not the story page`, async ({ page }) => {
    await withWorker(page);
    await page.goto(`/${role}/?fcm_token=abc`);
    expect(await manifestOf(page)).toBe(`/manifests/${role}.webmanifest`);
  });
}

test("story 1842 offline: /customer/?fcm_token=abc still opens the customer app", async ({ page, context }) => {
  await withWorker(page);
  await context.setOffline(true);
  await page.goto("/customer/?fcm_token=abc");
  expect(await manifestOf(page)).toBe("/manifests/customer.webmanifest");
});

test("story 1842 the story page at / still shows, online and offline", async ({ page, context }) => {
  await withWorker(page);
  await page.goto("/");
  expect(await manifestOf(page)).toBeNull();
  await context.setOffline(true);
  await page.goto("/");
  expect(await manifestOf(page)).toBeNull();
  await expect(page.locator("body")).not.toBeEmpty();
});
