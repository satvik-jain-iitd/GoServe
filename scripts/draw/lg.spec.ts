// 23 Dec: the logo keeps its own colours (his word). Three ways to give it a light ground on the logo screens, to choose one.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { newWelcome, routeImgs } from "./newlook";
import { OUT, one } from "./storylib";
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const INK = ".ui-landing-head .ui-kicker,.ui-welcome-kicker{color:#46524a!important}";
const V: Record<string, (w: boolean) => string> = {
  A: () => INK + ".st-panel{display:none}.ui-welcome-title{color:#263528!important}.ui-welcome-sub{color:#46524a!important}",
  B: () => ".st-panel::after{content:'';position:absolute;left:20px;right:20px;top:44px;height:92px;background:#fff;border-radius:10px}.ui-welcome header{position:relative;z-index:1}.ui-welcome .ui-lockup{width:88%!important}",
  C: (w) => INK + `.st-panel{top:166px!important;height:${w ? 340 : 126}px!important;border-radius:20px!important;left:0;right:0}`,
  D: (w) => INK + `.st-panel{top:166px!important;height:${w ? 340 : 126}px!important;border-radius:0 0 20px 20px!important}` };
for (const v of ["A", "B", "C", "D"]) test(v, async ({ page, context }) => { await routeImgs(context); await signinSetup(context, page, { size: { width: 412, height: 915 }, email: false }, {} as never); await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).waitFor(); await expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 10000 }); await page.waitForTimeout(600);
  await page.addStyleTag({ content: ".ui-welcome .rv-stage{border-radius:10px!important;box-shadow:0 10px 28px rgba(38,53,40,.2)}.rv-bars{top:auto!important;bottom:12px!important}.rv-bars i b{background:#FFDE59!important}.rv-cap{padding-bottom:28px!important}" }); await one(page, { h: 505 }); await newWelcome(page, { ways: "mobile", t: 1.0 }); await page.addStyleTag({ content: V[v](true) }); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/lg-${v}-2.png` });
  await page.reload(); await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210"); await page.waitForTimeout(400); await page.evaluate(() => { for (const b of document.querySelectorAll<HTMLElement>("button")) if (/Other ways/.test(b.textContent || "")) b.remove(); }); await one(page, { h: 292 }); await page.evaluate(() => { const i = document.getElementById("otp-phone")!; (i.closest<HTMLElement>(".ui-field") ?? i.parentElement!).style.marginTop = "66px"; }); await page.addStyleTag({ content: V[v](false) }); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/lg-${v}-3.png` }); });
