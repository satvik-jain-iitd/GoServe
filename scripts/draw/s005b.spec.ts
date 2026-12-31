// SCREEN-005, cards CR-0017 to CR-0019: current and expected pictures, simulated on the UNTOUCHED build (:4181), for the picture only. Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s005/exp"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (b: Browser) => b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
async function open(context: BrowserContext, page: Page, way: "email" | "mobile" = "email", initial: object = {}) {
  const s = await signinSetup(context, page, { size: { width: 412, height: 915 } }, initial as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: way === "email" ? "Continue with email" : "Continue with mobile" }).click();
  await page.getByRole("heading", { name: way === "email" ? "What is your email?" : "Where do we reach you?" }).waitFor();
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
  return s;
}
const clip = { x: 0, y: 190, width: 412, height: 260 };
const field = (page: Page) => page.getByLabel("Email", { exact: true });
// the bar of CR-0007 as built on audit-fixes (ui.css), and the 50% rest of CR-0011
const BUSY = `.ui-btn.is-busy { position: relative; overflow: hidden; }
.ui-btn.is-busy:disabled:not(.danger-fill) { background: var(--md-primary); color: var(--md-on-primary); }
.ui-busy-bar { position: absolute; left: 0; bottom: 0; height: 3px; width: 0; background: currentColor; border-radius: 0 3px 3px 0; animation: ui-busy-fill 3000ms cubic-bezier(.1,.7,.3,1) forwards; }
@keyframes ui-busy-fill { to { width: 90%; } }
form[data-rv-busy] .ui-ways > .ui-btn.ghost, form[data-rv-busy] .otp-box { opacity: 0.5; pointer-events: none; transition: opacity 120ms ease; }`;

test("CR-0017 the cursor waits in the field (email and number steps)", async ({ browser }) => {
  for (const way of ["email", "mobile"] as const) {
    const context = await ctx(browser); const page = await context.newPage(); await open(context, page, way);
    await page.screenshot({ path: `${OUT}/cursor-${way}-cur.png`, clip });
    facts[`cursor-${way}-before`] = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
    await page.locator(way === "email" ? "#otp-email" : "#otp-phone").focus(); await page.keyboard.press("Shift"); await page.waitForTimeout(200);   // simulated: the field is given the cursor
    facts[`cursor-${way}-after`] = await page.evaluate(() => { const i = document.activeElement as HTMLElement; const w = i.closest(".otp-box") as HTMLElement; const s = getComputedStyle(w); return { id: i.id, edge: s.borderTopColor, width: s.borderTopWidth }; });
    await page.screenshot({ path: `${OUT}/cursor-${way}-exp.png`, clip });
    await context.close();
  }
  save();
});

test("CR-0018 an email that is not complete says so", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await field(page).pressSequentially("asha@example"); await page.locator(".ui-welcome-title").click(); await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/shape-cur.png`, clip });
  facts.shapeBefore = await page.locator(".ui-signin-line").evaluate((e) => ({ words: e.textContent, role: e.getAttribute("role"), cls: e.className }));
  await page.locator(".ui-signin-line").evaluate((e) => { e.textContent = "Enter your full email, like name@example.com."; });   // simulated: the proposed words, in the same place and style
  facts.shapeAfter = await page.locator(".ui-signin-line").evaluate((e) => { const r = e.getBoundingClientRect(); return { words: e.textContent, box: [r.x, r.y, r.width, r.height], btn: document.querySelectorAll(".ui-ways .ui-btn")[1].getBoundingClientRect().y }; });
  await page.screenshot({ path: `${OUT}/shape-exp.png`, clip });
  save(); await context.close();
});

test("CR-0019 checking: Continue keeps its word and the bar; the field and Other ways rest", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, "email", { email: { status: 200, body: { ok: true, state: "new" }, delayMs: 4000 } });
  await page.addStyleTag({ content: BUSY });
  await field(page).fill("asha@example.com"); await page.waitForTimeout(150);
  const t0 = Date.now(); await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/busy-cur.png` });
  await page.evaluate(() => { const b = document.querySelectorAll<HTMLButtonElement>(".ui-ways .ui-btn")[1]; b.firstChild!.nodeValue = "Continue"; b.classList.add("is-busy"); b.setAttribute("aria-busy", "true");
    const s = document.createElement("span"); s.className = "ui-busy-bar"; s.setAttribute("aria-hidden", "true"); b.appendChild(s); document.querySelector("form.ui-signin-step")!.setAttribute("data-rv-busy", ""); });
  const at = async (ms: number, name: string, full = false) => { const w = ms - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); await page.screenshot({ path: `${OUT}/${name}.png`, ...(full ? {} : { clip: { x: 0, y: 808, width: 412, height: 72 } }) }); };
  await at(600, "busy-exp-full", true); await at(620, "busy-0600"); await at(1500, "busy-1500"); await at(2800, "busy-2800");
  facts.busy = await page.evaluate(() => { const b = document.querySelectorAll<HTMLButtonElement>(".ui-ways .ui-btn"); return { words: b[1].textContent, others: getComputedStyle(b[0]).opacity, field: getComputedStyle(document.querySelector(".otp-box")!).opacity, box: b[1].getBoundingClientRect().y }; });
  save(); await context.close();
});

test("CR-0019 leaving while checked: the welcome stays", async ({ browser }) => {
  // simulated: the answer is held back by the test, so the page shows what the change makes certain: nothing opens by itself
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, "email", { email: { status: 200, body: { ok: true, state: "password" }, delayMs: 20000 } });
  await field(page).fill("asha@example.com"); await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(200);
  await page.goBack(); await page.waitForTimeout(1800);
  facts.leaveExp = await page.locator(".ui-welcome-title").textContent();
  await page.screenshot({ path: `${OUT}/leave-exp.png` });
  save(); await context.close();
});
