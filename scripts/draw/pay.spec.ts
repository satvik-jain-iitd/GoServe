// 23 Dec, CR-0072 draft 2: the owner's comment c109e387 (Pay now above the bill, Cancel below: two places). The order page while an online payment is due, with every button in the one bottom bar. Real order page; the pay state is written in for the picture.
// 23 Dec, draft 3 of CR-0053 after his comment (the cream page and the search field read as dirty; the counter is too big). Built on m22.spec.ts.
// 22 Dec, second run: the menu final (CR-0053: the B2 layout he preferred, with the round + and the pill) and the colour directions (CR-0054),
// drawn on the live build (main b841882, :4180). His 12 menu pictures; prices and the one-line words are samples for the picture.
// Layout and colours are CSS injected for the picture; taps are real. D0 = today's colours, D1 = warm paper + yellow accents, D2 = D1 + yellow main buttons.
import { test, type Page, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import { setup, order } from "/home/claude/goserve/app/tests/e2e/helpers";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { NINE } from "/home/claude/goserve/app/tests/e2e/screensSteps";
import { ic, CSS, WHITE, FRESH } from "./payparts";
import { newWelcome, routeImgs } from "./newlook";
const OUT = "/home/claude/work/review/pay"; const IMG = "/home/claude/work/review/m013/img/";
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });

const go = async (page: Page, context: BrowserContext, night: boolean, w = 412, h = 915) => { if (night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } }); await page.setViewportSize({ width: w, height: h }); await setup(context, page, [order("placed")]); await page.goto("/customer/"); await page.getByRole("heading", { name: "Order placed" }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700); };
// v: a = Cancel outlined above, Pay now last. b = Pay now, then Cancel as a quiet line. state: ready | waiting | failed
const foot = (page: Page, v: string, state: string) => page.evaluate(([v, state, icon]) => {
  const st = document.querySelector<HTMLElement>(".ui-slip-stamp")!; const clk = document.querySelector<HTMLElement>(".ui-eta-by"); if (clk) { clk.textContent = state === "failed" ? "Not paid yet" : "Waiting for payment · 9:41"; } void st;
  const tot = document.querySelector(".ui-slip-total b")!; tot.textContent = "To pay online";
  const f = document.querySelector<HTMLElement>(".ui-bottom")!; const cancel = [...f.querySelectorAll<HTMLElement>("button")].find((b) => /Cancel order/.test(b.textContent || ""))!; for (const c of [...f.children]) if (c !== cancel) c.remove();
  const row = document.createElement("div"); row.className = "rv-use"; const words = state === "waiting" ? ["Finish in", "PhonePe"] : state === "failed" ? ["PhonePe did not finish", "Nothing was charged"] : ["Pay using", "PhonePe"];
  row.innerHTML = `${icon}<span class="t"><small>${words[0]}</small><b>${words[1]}${state === "failed" ? "" : ' <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg>'}</b></span><span class="a">₹640</span>`;
  const mk = (t: string, c: string) => { const b = document.createElement("button"); b.type = "button"; b.className = c; b.textContent = t; return b; };
  const pay = mk(state === "failed" ? "Try again ›" : state === "waiting" ? "Open the UPI app ›" : "Pay now ›", "ui-btn big"), cash = mk("Pay cash at the door instead", "ui-btn ghost big");
  if (v === "b") { const col = getComputedStyle(cancel).color; cancel.className = "ui-link"; cancel.style.cssText = `min-height:48px;color:${col};align-self:center;text-decoration:underline;margin:-4px auto -8px`; }
  f.replaceChildren(...(v === "a" ? [cancel, row, ...(state === "ready" ? [] : [cash]), pay] : [row, pay, ...(state === "ready" ? [] : [cash]), cancel]));
}, [v, state, ic("P")] as const);
for (const [n, v, st, night, w, h] of [["a", "a", "ready", false, 412, 915], ["b", "b", "ready", false, 412, 915], ["b-wait", "b", "waiting", false, 412, 915], ["b-fail", "b", "failed", false, 412, 915], ["b-night", "b", "ready", true, 412, 915], ["b-360", "b", "ready", false, 360, 640], ["now", "", "", false, 412, 915]] as const)
  test(n, async ({ page, context }) => { await go(page, context, night, w, h); if (v) { await page.addStyleTag({ content: CSS + (night ? "" : FRESH + WHITE) }); await foot(page, v, st); const o = await page.evaluate(() => { const f = document.querySelector(".ui-bottom")!; return [Math.round(f.getBoundingClientRect().height), ...[...f.children].map((c) => { const r = c.getBoundingClientRect(); return `${(c.textContent || "").slice(0, 14)} ${Math.round(r.width)}x${Math.round(r.height)} ${getComputedStyle(c).color}`; })]; }); console.log(n, JSON.stringify(o)); } await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${n}.png` }); });
