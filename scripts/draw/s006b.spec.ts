// SCREEN-006, cards CR-0020 to CR-0023: current and expected pictures, simulated on the UNTOUCHED build (:4181), for the picture only. Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s006/exp"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (b: Browser) => b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
const HAS = { email: { status: 200, body: { ok: true, state: "password" } } };
async function open(context: BrowserContext, page: Page, initial: object = {}) {
  const s = await signinSetup(context, page, { size: { width: 412, height: 915 } }, initial as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with email" }).click();
  await page.getByLabel("Email", { exact: true }).fill("asha@example.com"); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("heading", { name: /Set a password|Enter your password/ }).waitFor();
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
  return s;
}
const pw = (page: Page) => page.getByLabel("Password", { exact: true });
const clip = { x: 0, y: 190, width: 412, height: 260 };
// the bar of CR-0007 as built on audit-fixes (ui.css), and the 50% rest of CR-0011
const BUSY = `.ui-btn.is-busy { position: relative; overflow: hidden; }
.ui-btn.is-busy:disabled:not(.danger-fill) { background: var(--md-primary); color: var(--md-on-primary); }
.ui-busy-bar { position: absolute; left: 0; bottom: 0; height: 3px; width: 0; background: currentColor; border-radius: 0 3px 3px 0; animation: ui-busy-fill 3000ms cubic-bezier(.1,.7,.3,1) forwards; }
@keyframes ui-busy-fill { to { width: 90%; } }
form[data-rv-busy] .ui-ways > .ui-btn.ghost, form[data-rv-busy] .otp-box, form[data-rv-busy] .ui-code-row { opacity: 0.5; pointer-events: none; transition: opacity 120ms ease; }`;
// "Other ways to sign in" as the email step draws it: the same ghost button, put before Continue
const addOther = (page: Page) => page.evaluate(() => { const ways = document.querySelector(".ui-signin-step .ui-ways")!; const b = document.createElement("button"); b.type = "button"; b.className = "ui-btn big ghost"; b.textContent = "Other ways to sign in"; ways.insertBefore(b, ways.firstChild); });

test("CR-0020 the cursor waits in the password field", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await page.screenshot({ path: `${OUT}/cursor-cur.png`, clip });
  await pw(page).focus(); await page.keyboard.press("Shift"); await page.waitForTimeout(200);   // simulated: the field is given the cursor
  facts.cursor = await page.evaluate(() => { const w = document.querySelector(".otp-box.ui-pw") as HTMLElement; const s = getComputedStyle(w); return { id: document.activeElement?.id, edge: s.borderTopColor, width: s.borderTopWidth }; });
  await page.screenshot({ path: `${OUT}/cursor-exp.png`, clip }); save(); await context.close();
});

test("CR-0021 Show and Change email: 48 px touch areas", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  const draw = (dashed: boolean) => page.evaluate((dashed) => { document.querySelectorAll(".rv-hit").forEach((e) => e.remove()); const out: number[][] = [];
    for (const e of document.querySelectorAll(".ui-pw-show, .ui-code-row .ui-link")) { const r = e.getBoundingClientRect(); const h = dashed ? 48 : r.height; const w = Math.max(r.width, 48); const d = document.createElement("div"); d.className = "rv-hit";
      d.style.cssText = `position:fixed;left:${r.left + r.width / 2 - w / 2}px;top:${r.top + r.height / 2 - h / 2}px;width:${w}px;height:${h}px;border:2px ${dashed ? "dashed" : "solid"} #B3261E;border-radius:6px;box-sizing:border-box;pointer-events:none;z-index:50`; document.body.append(d); out.push([Math.round(w * 10) / 10, h]); } return out; }, dashed);
  facts.areasCur = await draw(false); await page.screenshot({ path: `${OUT}/links-cur.png`, clip });
  facts.areasExp = await draw(true); await page.screenshot({ path: `${OUT}/links-exp.png`, clip });
  facts.fieldBox = await page.locator(".otp-box.ui-pw").evaluate((e) => { const r = e.getBoundingClientRect(); return [r.y, r.height]; });
  save(); await context.close();
});

test("CR-0022 checking: Continue keeps its word and the bar; the field, Show and Change email rest", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, { signup: { status: 200, body: { ok: true, signed_in: true, session: { access_token: "x.y.z", refresh_token: "r2", expires_in: 3600 } }, delayMs: 4000 } });
  await page.addStyleTag({ content: BUSY });
  await pw(page).fill("kitchen-door-42"); await page.waitForTimeout(150);
  const t0 = Date.now(); await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/busy-cur.png` });
  await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>(".ui-signin-step .ui-ways .ui-btn")!; b.firstChild!.nodeValue = "Continue"; b.classList.add("is-busy"); b.setAttribute("aria-busy", "true");
    const s = document.createElement("span"); s.className = "ui-busy-bar"; s.setAttribute("aria-hidden", "true"); b.appendChild(s); document.querySelector("form.ui-signin-step")!.setAttribute("data-rv-busy", ""); });
  const at = async (ms: number, name: string, full = false) => { const w = ms - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); await page.screenshot({ path: `${OUT}/${name}.png`, ...(full ? {} : { clip: { x: 0, y: 808, width: 412, height: 72 } }) }); };
  await at(600, "busy-exp-full", true); await at(620, "busy-0600"); await at(1500, "busy-1500"); await at(2800, "busy-2800");
  facts.busy = await page.evaluate(() => ({ words: document.querySelector(".ui-signin-step .ui-ways .ui-btn")!.textContent, field: getComputedStyle(document.querySelector(".otp-box")!).opacity, row: getComputedStyle(document.querySelector(".ui-code-row")!).opacity }));
  save(); await context.close();
});

test("CR-0023 Other ways to sign in on the password step", async ({ browser }) => {
  for (const kind of ["new", "wrong"] as const) {
    const context = await ctx(browser); const page = await context.newPage();
    await open(context, page, kind === "wrong" ? { ...HAS, password: { status: 400, body: { code: "invalid_credentials", error: "invalid_grant", error_description: "Invalid login credentials" } } } : {});
    if (kind === "wrong") { await pw(page).fill("wrong-one"); await page.getByRole("button", { name: "Continue" }).click(); await page.getByRole("alert").filter({ hasText: /./ }).waitFor(); await page.waitForTimeout(300); }
    await page.screenshot({ path: `${OUT}/other-${kind}-cur.png` });
    await addOther(page); await page.waitForTimeout(150);
    facts[`other-${kind}`] = await page.evaluate(() => [...document.querySelectorAll(".ui-signin-step .ui-ways .ui-btn")].map((b) => { const r = b.getBoundingClientRect(); return [(b.textContent || "").trim(), r.y, r.height]; }));
    await page.screenshot({ path: `${OUT}/other-${kind}-exp.png` });
    await context.close();
  }
  save();
});
