// SCREEN-004, cards CR-0013 to CR-0016: AS-BUILT pictures from the audit-fixes build (:4180). Nothing is injected except the dashed touch areas of CR-0015, drawn from the real ::after boxes.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s004/built"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (b: Browser) => b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
async function open(context: BrowserContext, page: Page, initial: object = {}) {
  await signinSetup(context, page, { size: { width: 412, height: 915 } }, initial as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210");
  await page.getByRole("button", { name: "Send code" }).click(); await page.getByRole("heading", { name: "Enter the 6 digit code" }).waitFor();
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
}
const clip = { x: 0, y: 190, width: 412, height: 260 };
const okIn = { verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210", user_id: "x" }, delayMs: 4000 } };

test("CR-0013 as built: the cursor waits in box 1 with the app's edge", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await page.screenshot({ path: `${OUT}/focus-built.png` }); await page.screenshot({ path: `${OUT}/focus-built-clip.png`, clip });
  facts.focus = await page.evaluate(() => { const i = document.activeElement as HTMLInputElement; const s = getComputedStyle(i); return { label: i.getAttribute("aria-label"), border: s.borderTopColor, width: s.borderTopWidth, outline: s.outlineStyle, ac: i.autocomplete }; });
  save(); await context.close();
});

test("CR-0014 as built: the 6th digit checks the code with no tap", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, okIn);
  const strip = { x: 0, y: 190, width: 412, height: 700 };
  await page.getByLabel("Digit 1").pressSequentially("12345"); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/auto-1-five.png`, clip: strip });
  await page.getByLabel("Digit 6").pressSequentially("6");   // no tap on Verify
  await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}/auto-2-checking.png`, clip: strip });
  facts.auto = await page.evaluate(() => { const b = [...document.querySelectorAll<HTMLButtonElement>(".ui-ways .ui-btn")].pop()!; return { words: b.textContent, busy: b.getAttribute("aria-busy"), bar: !!b.querySelector(".ui-busy-bar") }; });
  await page.waitForTimeout(3800); await page.screenshot({ path: `${OUT}/auto-3-in.png` });
  facts.autoAfter = await page.evaluate(() => (document.querySelector("h1, h2")?.textContent || "").trim()); save(); await context.close();
});

test("CR-0015 as built: the two links' touch areas", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, { verify: { status: 200, body: { ok: false, error: "code_expired", message: "That code has expired. Tap Resend code." } } });
  await page.getByLabel("Digit 1").pressSequentially("123456"); await page.getByRole("alert").filter({ hasText: /./ }).waitFor(); await page.waitForTimeout(300);   // an expired code: both links show
  const row = { x: 0, y: 270, width: 412, height: 190 };
  await page.screenshot({ path: `${OUT}/links-plain.png`, clip: row });
  facts.links = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".ui-code-row .ui-link")].map((e) => { const r = e.getBoundingClientRect(); const a = getComputedStyle(e, "::after");
    const w = parseFloat(a.width), h = parseFloat(a.height); const d = document.createElement("div"); d.className = "rv-hit";
    d.style.cssText = `position:fixed;left:${r.left + r.width / 2 - w / 2}px;top:${r.top + r.height / 2 - h / 2}px;width:${w}px;height:${h}px;border:2px dashed #B3261E;border-radius:6px;box-sizing:border-box;pointer-events:none;z-index:50`; document.body.append(d);
    return { words: (e.textContent || "").trim(), box: [r.width, r.height], area: [w, h] }; }));
  await page.screenshot({ path: `${OUT}/links-built.png`, clip: row });
  save(); await context.close();
});

test("CR-0016 as built: Verify keeps its word and shows the bar while checking", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, okIn);
  await page.getByLabel("Digit 1").pressSequentially("12345"); await page.waitForTimeout(150);
  const t0 = Date.now(); await page.getByLabel("Digit 6").pressSequentially("6");
  const at = async (ms: number, name: string, full = false) => { const w = ms - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); await page.screenshot({ path: `${OUT}/${name}.png`, ...(full ? {} : { clip: { x: 0, y: 790, width: 412, height: 100 } }) }); };
  await at(600, "busy-built-full", true); await at(620, "busy-0600"); await at(1500, "busy-1500"); await at(2800, "busy-2800");
  facts.busy = await page.evaluate(() => { const b = [...document.querySelectorAll<HTMLButtonElement>(".ui-ways .ui-btn")].pop()!; const r = b.getBoundingClientRect(); return { words: b.textContent, box: [r.x, r.y, r.width, r.height], bg: getComputedStyle(b).backgroundColor, links: getComputedStyle(document.querySelector(".ui-code-row")!).opacity, boxes: getComputedStyle(document.querySelector(".otp-boxes")!).opacity, status: [...document.querySelectorAll(".sr-only[role=status]")].map((s) => s.textContent) }; });
  save(); await context.close();
});
