// SCREEN-003, cards CR-0010 to CR-0012: expected pictures, simulated on the UNTOUCHED build (:4181) by adding CSS (and, for CR-0011, the busy bar) in the page for the picture only.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s003/exp"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (b: Browser) => b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
async function open(context: BrowserContext, page: Page, night = false, initial: object = {}) {
  if (night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  await signinSetup(context, page, { size: { width: 412, height: 915 } }, initial as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
}
// CR-0010: every field's edge takes the outlined button's colour
const FIELD = `.ui-field .otp-box, .ui-form input:where(:not(.ui-switch)), .ui-form textarea, .otp-boxes input { border-color: var(--md-outline) !important; }`;
// CR-0011: the bar of CR-0007, as built on audit-fixes (ui.css), and the waiting look kept off while sending
const BUSY = `.ui-btn.is-busy { position: relative; overflow: hidden; }
.ui-btn.is-busy:disabled:not(.danger-fill) { background: var(--md-primary); color: var(--md-on-primary); }
.ui-busy-bar { position: absolute; left: 0; bottom: 0; height: 3px; width: 0; background: currentColor; border-radius: 0 3px 3px 0; animation: ui-busy-fill 3000ms cubic-bezier(.1,.7,.3,1) forwards; }
@keyframes ui-busy-fill { to { width: 90%; } }
form[data-busy] .ui-ways > .ui-btn.ghost, form[data-busy] .otp-box { opacity: 0.5; pointer-events: none; transition: opacity 120ms ease; }`;
// CR-0012: in Night the waiting button gets a 1 px edge inside it, so its size does not change
const EDGE = `[data-theme="night"] .ui-btn:disabled:not(.danger-fill) { box-shadow: inset 0 0 0 1px var(--gs-gray); }`;
const edge = (page: Page) => page.evaluate(() => { const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => s.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number); const r = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const box = document.querySelector(".otp-phone.otp-box")!; const card = getComputedStyle(document.querySelector(".ui-slip") ?? box.parentElement!).backgroundColor; const b = getComputedStyle(box).borderTopColor;
  const btn = document.querySelector<HTMLButtonElement>('button[type="submit"]')!; const bs = getComputedStyle(btn); const r2 = btn.getBoundingClientRect();
  return { fieldEdge: b, card, fieldEdgeContrast: r(rgb(b), rgb(card)), button: { words: btn.textContent, disabled: btn.disabled, bg: bs.backgroundColor, shadow: bs.boxShadow, box: [r2.x, r2.y, r2.width, r2.height] } }; });

for (const night of [false, true])
  test(`CR-0010 field edge ${night ? "night" : "day"}`, async ({ browser }) => {
    const context = await ctx(browser); const page = await context.newPage(); await open(context, page, night);
    const t = night ? "night" : "day"; await page.screenshot({ path: `${OUT}/field-cur-${t}.png` }); facts[`field-cur-${t}`] = await edge(page);
    await page.addStyleTag({ content: FIELD }); await page.waitForTimeout(100); await page.screenshot({ path: `${OUT}/field-exp-${t}.png` }); facts[`field-exp-${t}`] = await edge(page);
    await page.getByLabel("Mobile").pressSequentially("98765"); await page.locator("h2").click(); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/field-exp-${t}-typed.png` });
    save(); await context.close();
  });

test("CR-0011 sending keeps Send code and shows the bar", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, false, { send: { status: 200, body: { ok: true, expires_in_s: 600 }, delayMs: 4000 } });
  await page.addStyleTag({ content: BUSY }); await page.getByLabel("Mobile").fill("9876543210"); await page.waitForTimeout(150);
  const clip = { x: 0, y: 730, width: 412, height: 150 };
  await page.screenshot({ path: `${OUT}/send-before.png`, clip });
  const t0 = Date.now(); await page.getByRole("button", { name: "Send code" }).click();
  await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('button[type="submit"]')!; b.firstChild!.nodeValue = "Send code"; b.classList.add("is-busy"); b.setAttribute("aria-busy", "true");
    const s = document.createElement("span"); s.className = "ui-busy-bar"; s.setAttribute("aria-hidden", "true"); b.appendChild(s); b.closest("form")!.setAttribute("data-busy", ""); });
  const at = async (ms: number, name: string, full = false) => { const w = ms - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); await page.screenshot({ path: `${OUT}/${name}.png`, ...(full ? {} : { clip }) }); };
  await at(150, "send-0150"); await at(600, "send-0600-full", true); await at(620, "send-0600"); await at(1500, "send-1500"); await at(2800, "send-2800");
  facts.sending = await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('button[type="submit"]')!; const r = b.getBoundingClientRect(); const bar = b.querySelector(".ui-busy-bar")!.getBoundingClientRect();
    return { words: b.textContent, box: [r.x, r.y, r.width, r.height], bar: [bar.width, bar.height], others: getComputedStyle(document.querySelector(".ui-ways .ui-btn.ghost")!).opacity }; });
  await page.getByRole("heading", { name: "Enter the 6 digit code" }).waitFor({ timeout: 8000 }); save(); await context.close();
});

test("CR-0012 night waiting edge", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, true);
  await page.getByLabel("Mobile").pressSequentially("98765"); await page.waitForTimeout(200);
  facts["night-cur"] = await edge(page); await page.screenshot({ path: `${OUT}/night-cur.png` });
  await page.addStyleTag({ content: EDGE }); await page.waitForTimeout(100); facts["night-exp"] = await edge(page); await page.screenshot({ path: `${OUT}/night-exp.png` });
  await page.screenshot({ path: `${OUT}/night-exp-btn.png`, clip: { x: 0, y: 730, width: 412, height: 150 } }); await page.screenshot({ path: `${OUT}/night-cur-btn.png`, clip: { x: 0, y: 730, width: 412, height: 150 } }).catch(() => {});
  save(); await context.close();
});
