// 23 Dec, his question on the CR-0049 card: "jahan pe tum bas ek option de rahe ho ... agar wahan pe do option aa gaye ya teen option aa gaye, tab kaise ye adjust hoga?"
// The proposed welcome (CR-0051 reel, CR-0052 ways switched in admin) with one, two and three ways on, at 412 x 915 and 360 x 640. Live build (main b841882, :4180);
// the ways are switched by the test server as the admin's switches would; the reel is drawn in by newlook.ts. Nothing in the app is changed.
import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { newWelcome, routeImgs } from "./newlook";
const OUT = "/home/claude/work/review/ways"; const F = `${OUT}/facts.json`;
const note = (k: string, v: unknown) => { const all = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {}; all[k] = v; fs.writeFileSync(F, JSON.stringify(all, null, 1)); };
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
for (const size of [{ width: 412, height: 915 }, { width: 360, height: 640 }]) for (const n of [1, 2, 3] as const) test(`ways ${n} at ${size.width}`, async ({ page, context }) => {
  await routeImgs(context); await signinSetup(context, page, { email: n === 3, size }); await page.goto("/customer/");
  await expect(page.getByRole("button", { name: "Continue with mobile" })).toBeVisible(); await expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 10000 }); await page.waitForTimeout(300);
  await newWelcome(page, { ways: n === 1 ? "mobile" : "keep", t: 1.0 }); await page.waitForTimeout(300);
  const m = await page.evaluate(() => { const reel = document.querySelector(".ui-welcome-thali") as HTMLElement; const stage = reel.querySelector(".rv-stage") as HTMLElement; const body = document.querySelector(".ui-slip-body") as HTMLElement; const sc = document.scrollingElement!;
    const btns = [...document.querySelectorAll<HTMLElement>(".ui-welcome .ui-ways button")].map((b) => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { words: (b.textContent || "").trim(), top: Math.round(r.top), h: Math.round(r.height), filled: cs.backgroundColor === "rgb(69, 101, 78)" }; });
    const terms = (document.querySelector(".ui-welcome-terms") as HTMLElement).getBoundingClientRect(); const slip = (document.querySelector(".ui-slip") as HTMLElement).getBoundingClientRect();
    return { reel: [Math.round(reel.clientWidth), Math.round(reel.clientHeight)], short: stage.classList.contains("short"), buttons: btns, termsTop: Math.round(terms.top), slipBottom: Math.round(slip.bottom), pageScrolls: sc.scrollHeight > sc.clientHeight + 1, slipScrolls: body.scrollHeight > body.clientHeight + 1, viewport: [innerWidth, innerHeight] }; });
  note(`w${n}-${size.width}`, m); console.log(`w${n}-${size.width}`, JSON.stringify(m)); await page.screenshot({ path: `${OUT}/w${n}-${size.width}.png` });
});
// which button is filled when mobile is off (measured only, no picture on the board)
for (const [k, o] of [["email+google", { mobile: false }], ["google", { email: false, mobile: false }]] as const) test(`filled ${k}`, async ({ page, context }) => {
  await routeImgs(context); await signinSetup(context, page, { ...o, size: { width: 412, height: 915 } }); await page.goto("/customer/"); await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible(); await expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 10000 });
  const b = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".ui-welcome .ui-ways button")].map((b) => ({ words: (b.textContent || "").trim(), filled: getComputedStyle(b).backgroundColor === "rgb(69, 101, 78)" })));
  note(`filled-${k}`, b); console.log(`filled-${k}`, JSON.stringify(b));
});
