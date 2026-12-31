// 23 Dec: CR-0063 locked, so the promise line comes with the name and rises with it.
// 22 Dec, second run: every board picture of the welcome redrawn with the proposed welcome (CR-0051 A, CR-0052), on the live build (main b841882, :4180).
// The welcome is changed for the picture by newlook.ts (reel photo, captions, bars; mobile only unless the card needs Google). Nothing else is injected,
// except: the dashed touch areas (as before), the moved name for the intro frames (as s001n), and the words named in each test.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import { signinSetup, toMobile, toCode } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { newWelcome, routeImgs } from "./newlook";
const OUT = "/home/claude/work/review/fo"; fs.mkdirSync(OUT, { recursive: true });
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const SIZE = { width: 412, height: 915 };
const F = `${OUT}/facts.json`; const note = (k: string, v: unknown) => { const all = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {}; all[k] = v; fs.writeFileSync(F, JSON.stringify(all, null, 1)); };
const gone = (page: Page) => expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 10000 });
const shot = async (page: Page, n: string, wait = 300) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${OUT}/${n}.png` }); };
const mobileBtn = (page: Page) => page.getByRole("button", { name: "Continue with mobile" });
const google = (page: Page) => page.getByRole("button", { name: "Continue with Google" });
const opened = async (page: Page) => { await page.goto("/customer/"); await expect(mobileBtn(page)).toBeVisible(); await gone(page); await page.waitForTimeout(300); };
const dashed = (page: Page, sel: string) => page.evaluate((sel) => document.querySelectorAll<HTMLElement>(sel).forEach((e) => {
  const r = e.getBoundingClientRect(), a = getComputedStyle(e, "::after"), w = parseFloat(a.width), h = parseFloat(a.height); const d = document.createElement("div");
  d.style.cssText = `position:fixed;left:${r.left + r.width / 2 - w / 2}px;top:${r.top + r.height / 2 - h / 2}px;width:${w}px;height:${h}px;border:2px dashed #B3261E;border-radius:6px;box-sizing:border-box;pointer-events:none;z-index:50`; document.body.append(d);
}), sel);

// ---- SCREEN-001: the first open, frame by frame, ending on the new welcome ----
// [t, name opacity, glide 0..1, rest opacity]
const FRAMES: [number, number, number, number][] = [[0, 0, 0, 0], [0.3, 0.5, 0, 0], [0.6, 1, 0, 0], [1.05, 1, 0.82, 0], [1.3, 1, 1, 0], [1.45, 1, 1, 0.5], [1.6, 1, 1, 1], [5.0, 1, 1, 1]];
const frame = (page: Page, [, o, g, r]: [number, number, number, number]) => page.evaluate(([o, g, r]) => {
  const lock = document.querySelector("main.ui-welcome .ui-lockup") as HTMLElement; lock.style.transform = ""; const b = lock.getBoundingClientRect();
  const cw = Math.min(innerWidth * 0.62, 300), s0 = cw / b.width, dx = innerWidth / 2 - (b.left + b.width / 2), dy = innerHeight / 2 - (b.top + b.height / 2), s = s0 + (1 - s0) * g;
  lock.style.transformOrigin = "center"; lock.style.transform = `translate(${dx * (1 - g)}px, ${dy * (1 - g)}px) scale(${s})`; lock.style.opacity = String(o);
  const chain = new Set<Element>(); for (let e: Element | null = lock; e && e !== document.body; e = e.parentElement) chain.add(e);
  for (const e of chain) for (const k of [...(e.parentElement?.children ?? [])]) if (!chain.has(k) && k !== lock) (k as HTMLElement).style.opacity = String(r);
  const line = [...document.querySelectorAll<HTMLElement>("main.ui-welcome *")].filter((e) => /^Hot meals from our kitchen/.test((e.textContent || "").trim())).pop()!;
  line.style.transform = ""; const l = line.getBoundingClientRect(), n = lock.getBoundingClientRect(); line.style.transform = `translateY(${n.bottom + (l.top - b.bottom) - l.top}px)`; line.style.opacity = String(o);
  const reel = document.querySelector(".ui-welcome-thali")!.getBoundingClientRect();
  return { header: [Math.round(b.width), Math.round(b.left), Math.round(b.top)], centreWidth: Math.round(cw), reel: [Math.round(reel.width), Math.round(reel.height)] };
}, [o, g, r]);
for (const size of [SIZE, { width: 360, height: 640 }]) test(`intro ${size.width}`, async ({ page, context }) => {
  await routeImgs(context); await signinSetup(context, page, { size }); await opened(page);
  for (const f of FRAMES) { await newWelcome(page, { t: Math.max(0, f[0] - 1.6) }); note(`intro${size.width}`, await frame(page, f)); await page.waitForTimeout(80); await page.screenshot({ path: `${OUT}/f${size.width}-t${String(Math.round(f[0] * 100)).padStart(3, "0")}.png` }); }
});
