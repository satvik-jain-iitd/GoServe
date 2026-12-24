// Card CR-0002: no internet at open on a signed-in phone shows the one no-internet screen and keeps the sign-in (the sign-in screen used to show). The opening itself, its film and its stall are
// held by the locked gate (locked/way-in, locked/breaks) and by first-picture.spec.ts.
import { test, expect } from "@playwright/test";
import { setup } from "./helpers";

test.use({ serviceWorkers: "block" });   // every request is the page's own, so a refused request is refused for certain

test("Given a signed-in phone and a server that cannot be reached, when the app opens, then the no-internet screen shows, the sign-in is kept, and Try again opens the app", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  await expect(page.getByRole("button", { name: /^Add / }).first()).toBeVisible({ timeout: 12_000 });   // a first, good open: the phone now holds a sign-in
  const saved = await page.evaluate(() => Object.keys(window.localStorage).filter((k) => /^sb-.*-auth-token$/.test(k)).map((k) => window.localStorage.getItem(k)));
  expect(saved).toHaveLength(1);
  let down = true;
  await context.route("https://test.supabase.co/**", (route) => (down ? route.abort("internetdisconnected") : route.fallback()));
  await page.reload();
  await expect(page.getByText("Could not connect to the internet.", { exact: true })).toBeVisible({ timeout: 8000 });
  await expect(page.getByText("Sign in to start")).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(window.localStorage).filter((k) => /^sb-.*-auth-token$/.test(k)).map((k) => window.localStorage.getItem(k)))).toEqual(saved);
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Could not connect to the internet.", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Sign in to start")).toHaveCount(0);
});
