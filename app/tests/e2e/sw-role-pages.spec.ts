import { test, expect, type Page } from "@playwright/test";

// Story 1842: the Android app opens /customer/?fcm_token=... The service worker fell back to the page of the bare address for any address with a query.
// Role pages carry their own manifest link. That tells them apart.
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

test("24 Dec: each app has its own worker at its own address, and none sits at / for all of them", async ({ page }) => {
  for (const role of ["customer", "kitchen", "rider", "admin"]) { await page.goto(`/${role}/`); await page.evaluate(async () => { await navigator.serviceWorker.ready; }); }
  const paths = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((r) => new URL(r.scope).pathname).sort());
  expect(paths).toEqual(["/admin/", "/customer/", "/kitchen/", "/rider/"]);
});

test("24 Dec: the one worker of before goes at the next visit, when nobody hears through it", async ({ page }) => {
  await page.goto("/privacy/");
  await page.evaluate(async () => { const r = await navigator.serviceWorker.register("/sw.js", { scope: "/" }); while (!r.active) await new Promise((go) => setTimeout(go, 50)); });
  await page.goto("/customer/");
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((r) => new URL(r.scope).pathname))).toEqual(["/customer/"]);
});

test("CR-0151: with the worker ready, the bare address still opens the customer app", async ({ page }) => {
  await withWorker(page);
  await page.goto("/");
  await expect(page).toHaveURL(/\/customer\/$/);
  expect(await manifestOf(page)).toBe("/manifests/customer.webmanifest");
});
