// SCREEN-002, label 15: after the sign-in ended on "Place order", where does the customer land once signed in again? Untouched build.
import { test, type Page } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s002"; const F = `${OUT}/facts.json`;
const put = (k: string, v: unknown) => { const f = JSON.parse(fs.readFileSync(F, "utf8")); f[k] = v; fs.writeFileSync(F, JSON.stringify(f, null, 1)); console.log(k, JSON.stringify(v)); };
const where = (page: Page) => page.evaluate(() => ({ h: [...document.querySelectorAll("h1, h2")].map((e) => (e.textContent || "").trim()).filter(Boolean).slice(0, 4), capsule: !!document.querySelector(".ui-capsule"), bar: (document.querySelector(".ui-sticky, .ui-cartbar, [class*=sticky]") as HTMLElement | null)?.innerText?.replace(/\s+/g, " ").trim() ?? null,
  buttons: [...document.querySelectorAll("button")].map((b) => (b.textContent || "").trim()).filter(Boolean).slice(0, 12), draft: localStorage.getItem("gs-draft") }));
async function toWall(page: Page, net: any) {
  await page.goto("/customer/"); await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.getByRole("button", { name: /View bill/ }).click(); await page.getByLabel("Phone").fill("9876543210");
  net.state.anonymous = true;
  await page.evaluate(() => { localStorage.setItem("gs-device-user", "owner"); for (const k of Object.keys(localStorage)) if (k.startsWith("sb-")) localStorage.removeItem(k); });
  await page.getByRole("button", { name: /Place order/ }).click(); await page.getByRole("button", { name: "Continue with Google" }).waitFor();
}
const ctx = (browser: any) => browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
test("signed in again with the mobile code, on the same page", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); const { net } = await signinSetup(context, page, { size: { width: 412, height: 915 } }); net.state.anonymous = false;
  await toWall(page, net); const wall = await where(page);
  await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210"); await page.getByRole("button", { name: /Send code/ }).click();
  await page.waitForTimeout(600); const boxes = page.locator('input[inputmode="numeric"], input[autocomplete="one-time-code"]'); const n = await boxes.count();
  if (n === 1) await boxes.first().fill("123456"); else for (let i = 0; i < n; i++) await boxes.nth(i).fill(String((i + 1) % 10));
  net.state.anonymous = false; await page.waitForTimeout(400); const v = page.getByRole("button", { name: /Verify/ }); if (await v.count()) await v.click().catch(() => {});
  await page.waitForTimeout(2500); const after = await where(page); await page.screenshot({ path: `${OUT}/lost-after-mobile.png` });
  put("lostThenMobile", { wall: wall.buttons, after, placed: net.calls.place.length }); await context.close();
});
test("signed in again with Google: the page comes back from Google", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); const { net } = await signinSetup(context, page, { size: { width: 412, height: 915 } }); net.state.anonymous = false;
  await toWall(page, net);
  net.state.anonymous = false; await page.evaluate(() => { try { sessionStorage.setItem("gs-return", "menu"); } catch { /* */ } }); await page.goto("/customer/"); await page.waitForTimeout(3000);
  const after = await where(page); await page.screenshot({ path: `${OUT}/lost-after-google.png` }); put("lostThenGoogle", { after, placed: net.calls.place.length }); await context.close();
});
