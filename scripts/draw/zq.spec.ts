// 23 Dec: the final pictures of screens 001 to 012, for each screen's own board (self-prompt 23dec-consolidate). The logo is the app's own file, never recoloured.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import { setup, order, typePlace } from "/home/claude/goserve/app/tests/e2e/helpers";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { newWelcome, routeImgs } from "./newlook";
import { night, tiles, one, top, swap, code } from "./storylib";
const Z = "/home/claude/work/review/zt";
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const S = { width: 412, height: 915 }, SM = { width: 360, height: 640 }; type Sz = typeof S;
const T = (s: Sz) => (s.width === 412 ? 292 : 262);
const GEO = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sample Road, Sampletown, Sample State 900001", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };
const gone = async (page: Page) => { await expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 10000 }); await page.waitForTimeout(600); await page.evaluate(() => document.fonts.ready); };
const snap = async (page: Page, n: string) => { await page.waitForTimeout(280); const f = await page.evaluate(() => { const g = (s: string) => { const e = [...document.querySelectorAll<HTMLElement>(s)].filter((x) => x.getBoundingClientRect().width > 0).pop(); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }; return { title: g(".ui-slip-title, .ui-welcome-title"), sub: g(".ui-slip-why, .ui-welcome-sub"), main: g(".st-join, .rv-row, .ui-btn.big:not(.ghost), .ui-ways .ui-btn"), band: g(".st-panel, .ui-pinmap-top"), over: document.documentElement.scrollHeight - innerHeight }; }); console.log("KM", n, JSON.stringify(f)); await page.screenshot({ path: `${Z}/${n}.png` }); };
const noNotif = (c: BrowserContext) => c.addInitScript(() => { if (typeof Notification === "undefined") (window as unknown as { Notification: unknown }).Notification = function () {}; Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true }); });
const dump = (page: Page) => page.evaluate(() => { const o: string[] = []; const w = (e: Element, n: number) => { const r = e.getBoundingClientRect(); o.push("..".repeat(n) + e.tagName + "." + (e.getAttribute("class") ?? "") + " " + [r.left, r.top, r.width, r.height].map(Math.round)); if (n < 8 && e.tagName.toLowerCase() !== "svg") for (const c of [...e.children]) w(c, n + 1); }; w(document.querySelector(".ui-landing")!, 0); return o.join(" ;; "); });
test("p1", async ({ page, context }) => { await page.setViewportSize(S); await setup(context, page, [], { pin: null }); await noNotif(context); await page.goto("/customer/"); await page.getByRole("button", { name: "Turn on alerts" }).waitFor(); await gone(page); console.log("KM", await dump(page)); });
test("p2", async ({ page, context }) => { await page.setViewportSize(S); await setup(context, page, [], { pin: null }); await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).waitFor(); await gone(page); console.log("KM", await dump(page)); });
