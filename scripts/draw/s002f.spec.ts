// SCREEN-002, label 15: the proposed line on the wall after a lost sign-in. Untouched build, line added in the page for the picture only.
import { test } from "@playwright/test";
import { setup } from "/home/claude/work/app-asis/tests/e2e/helpers";
test("lost sign-in wall with a line", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const page = await context.newPage(); const net = await setup(context, page);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.getByRole("button", { name: /View bill/ }).click(); await page.getByLabel("Phone").fill("9876543210");
  net.state.anonymous = true;
  await page.evaluate(() => { localStorage.setItem("gs-device-user", "owner"); for (const k of Object.keys(localStorage)) if (k.startsWith("sb-")) localStorage.removeItem(k); });
  await page.getByRole("button", { name: /Place order/ }).click(); await page.getByRole("button", { name: "Continue with Google" }).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".ui-thali img")].every((i) => i.complete && i.naturalWidth > 0)); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => { const t = document.querySelector(".ui-welcome-terms")!; const p = document.createElement("p"); p.setAttribute("role", "status"); p.className = "ui-welcome-sub";
    p.style.cssText = "margin: 0; font-weight: 600; color: var(--md-on-surface); text-align: center"; p.textContent = "You were signed out. Sign in to place your order. Your bill is kept."; t.parentElement!.insertBefore(p, t); });
  await page.waitForTimeout(200); await page.screenshot({ path: "/home/claude/work/review/s002/exp/lost-line.png" });
  console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("main.ui-welcome button")].map((b) => Math.round(b.getBoundingClientRect().y)))));
  await context.close();
});
