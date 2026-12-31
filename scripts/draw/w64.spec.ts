// 23 Dec: CR-0064 redrawn on the welcome he chose (CR-0051 reel, CR-0052 mobile only); the thali is gone from the card.
import { test } from "@playwright/test";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { newWelcome, routeImgs } from "./newlook";
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
test("w64", async ({ page, context }) => { await routeImgs(context); await signinSetup(context, page, { size: { width: 412, height: 915 } }); await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).waitFor(); await page.locator(".ui-start").waitFor({ state: "detached" }); await page.waitForTimeout(400);
  const O = "/home/claude/work/review/bar/"; await newWelcome(page, { t: 1.0 }); await page.waitForTimeout(200); await page.screenshot({ path: O + "w64-base.png" });
  await page.evaluate(() => { const k = document.querySelector(".ui-welcome-kicker") as HTMLElement; const p = k.cloneNode() as HTMLElement; p.style.marginTop = "4px"; p.textContent = "One price. One delivery charge. Nothing hidden."; k.after(p);
    const t = document.querySelector(".ui-welcome-terms") as HTMLElement; const b = document.createElement("button"); b.type = "button"; b.className = "ui-link"; b.style.cssText = "display:block;margin:12px auto 10px;font-size:15px;font-weight:600"; b.textContent = "See today's menu first"; t.style.marginTop = "0"; t.before(b); });
  await newWelcome(page, { t: 1.0 }); await page.waitForTimeout(200); await page.screenshot({ path: O + "w64-new.png" });
  console.log("REEL", await page.evaluate(() => [document.querySelector(".ui-welcome-thali")!.clientHeight, document.scrollingElement!.scrollHeight > innerHeight])); });
