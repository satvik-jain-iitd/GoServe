// SCREEN-004, cards CR-0013 to CR-0016: expected pictures simulated on the UNTOUCHED build (:4181), for the picture only. Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s004/exp"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (b: Browser) => b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
async function open(context: BrowserContext, page: Page, initial: object = {}) {
  await signinSetup(context, page, { size: { width: 412, height: 915 } }, initial as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210");
  await page.getByRole("button", { name: "Send code" }).click(); await page.getByRole("heading", { name: "Enter the 6 digit code" }).waitFor();
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
}
const clip = { x: 0, y: 190, width: 412, height: 260 };
const BUSY = `.ui-btn.is-busy { position: relative; overflow: hidden; }
.ui-btn.is-busy:disabled:not(.danger-fill) { background: var(--md-primary); color: var(--md-on-primary); }
.ui-busy-bar { position: absolute; left: 0; bottom: 0; height: 3px; width: 0; background: currentColor; border-radius: 0 3px 3px 0; animation: ui-busy-fill 3000ms cubic-bezier(.1,.7,.3,1) forwards; }
@keyframes ui-busy-fill { to { width: 90%; } }
.rv-busy .ui-code-row > *, .rv-busy .otp-boxes { opacity: 0.5; pointer-events: none; transition: opacity 120ms ease; }`;

test("CR-0013 the cursor waits in the first box", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await page.screenshot({ path: `${OUT}/focus-cur.png` }); await page.screenshot({ path: `${OUT}/focus-cur-clip.png`, clip });
  await page.addStyleTag({ content: ".otp-boxes input:focus-visible { outline: none; border: 2px solid var(--md-primary); }" });   // the tapped edge every other field has (story 1397), in place of the browser's black ring
  await page.getByLabel("Digit 1").focus(); await page.keyboard.press("Shift"); await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/focus-ring-today.png`, clip }).catch(() => {});   // a keyboard focus, so the box shows its tapped edge
  facts.focus = await page.evaluate(() => { const i = document.activeElement as HTMLInputElement; const s = getComputedStyle(i); return { label: i.getAttribute("aria-label"), border: s.borderTopColor, width: s.borderTopWidth, ac: i.autocomplete }; });
  await page.screenshot({ path: `${OUT}/focus-exp.png` }); await page.screenshot({ path: `${OUT}/focus-exp-clip.png`, clip }); save(); await context.close();
});

test("CR-0014 the 6th digit checks the code at once", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage();
  const { c } = await open(context, page, { verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210", user_id: "x" }, delayMs: 3000 } }).then(() => ({ c: null }));
  const strip = { x: 0, y: 190, width: 412, height: 700 };
  await page.getByLabel("Digit 1").pressSequentially("12345"); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/auto-1-five.png`, clip: strip });
  await page.getByLabel("Digit 6").pressSequentially("6");
  await page.getByRole("button", { name: "Verify" }).click();   // simulated: the app would do this by itself on the 6th digit
  await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}/auto-2-checking.png`, clip: strip });
  await page.waitForTimeout(3200); await page.screenshot({ path: `${OUT}/auto-3-in.png` });
  facts.autoAfter = await page.evaluate(() => (document.querySelector("h1, h2")?.textContent || "").trim()); void c; save(); await context.close();
});

test("CR-0015 the two links get a 48 px touch area", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, { verify: { status: 200, body: { ok: false, error: "code_expired", message: "That code has expired. Tap Resend code." } } });
  // expired code: both links show (Change number and Resend code)
  await page.getByLabel("Digit 1").pressSequentially("123456"); await page.getByRole("button", { name: "Verify" }).click(); await page.getByRole("alert").filter({ hasText: /./ }).waitFor(); await page.waitForTimeout(300);
  const row = { x: 0, y: 270, width: 412, height: 190 };
  const boxes = await page.evaluate(() => [...document.querySelectorAll(".ui-code-row .ui-link")].map((e) => { const r = e.getBoundingClientRect(); return { words: (e.textContent || "").trim(), box: [r.x, r.y, r.width, r.height] }; }));
  const cells = await page.evaluate(() => { const r = document.querySelector(".otp-boxes")!.getBoundingClientRect(); const l = document.querySelector(".ui-signin-line")!.getBoundingClientRect(); return { boxesBottom: r.bottom, lineTop: l.top }; });
  facts.links = { boxes, ...cells };
  const draw = (dashed: boolean) => page.evaluate(({ dashed }) => { document.querySelectorAll(".rv-hit").forEach((e) => e.remove());
    for (const e of document.querySelectorAll(".ui-code-row .ui-link")) { const r = e.getBoundingClientRect(); const h = dashed ? 48 : r.height; const w = Math.max(r.width, 48); const d = document.createElement("div"); d.className = "rv-hit";
      d.style.cssText = `position:fixed;left:${r.left + r.width / 2 - w / 2}px;top:${r.top + r.height / 2 - h / 2}px;width:${w}px;height:${h}px;border:2px ${dashed ? "dashed" : "solid"} #B3261E;border-radius:6px;box-sizing:border-box;pointer-events:none;z-index:50`; document.body.append(d); } }, { dashed });
  await draw(false); await page.screenshot({ path: `${OUT}/links-cur.png`, clip: row }); await draw(true); await page.screenshot({ path: `${OUT}/links-exp.png`, clip: row });
  save(); await context.close();
});

test("CR-0016 Verify keeps its word and shows the bar while checking", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, { verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210", user_id: "x" }, delayMs: 4000 } });
  await page.addStyleTag({ content: BUSY });
  await page.getByLabel("Digit 1").pressSequentially("123456"); await page.waitForTimeout(150);
  const t0 = Date.now(); await page.getByRole("button", { name: "Verify" }).click(); await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/busy-cur.png` });
  await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>(".ui-ways .ui-btn")!; b.firstChild!.nodeValue = "Verify"; b.classList.add("is-busy"); b.setAttribute("aria-busy", "true");
    const s = document.createElement("span"); s.className = "ui-busy-bar"; s.setAttribute("aria-hidden", "true"); b.appendChild(s); document.querySelector("main.ui-welcome")!.classList.add("rv-busy"); });
  const at = async (ms: number, name: string, full = false) => { const w = ms - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); await page.screenshot({ path: `${OUT}/${name}.png`, ...(full ? {} : { clip: { x: 0, y: 790, width: 412, height: 100 } }) }); };
  await at(600, "busy-exp-full", true); await at(620, "busy-0600"); await at(1500, "busy-1500"); await at(2800, "busy-2800");
  facts.busy = await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>(".ui-ways .ui-btn")!; const r = b.getBoundingClientRect(); return { words: b.textContent, box: [r.x, r.y, r.width, r.height], links: getComputedStyle(document.querySelector(".ui-code-row > *")!).opacity }; });
  save(); await context.close();
});
