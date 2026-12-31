// SCREEN-005 Sign in · email: pictures and measured facts from the UNTOUCHED build (:4181). Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s005"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
type Opt = { w?: number; h?: number; night?: boolean };
const ctx = (b: Browser, o: Opt = {}) => b.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
async function open(context: BrowserContext, page: Page, o: Opt = {}, initial: object = {}) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  const s = await signinSetup(context, page, { size: { width: o.w ?? 412, height: o.h ?? 915 } }, initial as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with email" }).click();
  await page.getByRole("heading", { name: "What is your email?" }).waitFor();
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
  return s;
}
const field = (page: Page) => page.getByLabel("Email", { exact: true });
const measure = (page: Page) => page.evaluate(() => {
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e: Element | null): number[] => { for (let n: Element | null = e; n; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.99) return b.c; } return [255, 255, 255]; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const box = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  const text = (e: Element | null) => { if (!e) return null; const cs = getComputedStyle(e); return { words: (e.textContent || "").trim(), box: box(e), size: cs.fontSize, weight: cs.fontWeight, color: cs.color, contrast: ratio(rgb(cs.color)!.c, bgOf(e)), role: e.getAttribute("role"), align: cs.textAlign }; };
  const q = (s: string) => document.querySelector(s);
  const root = q("main.ui-welcome") as HTMLElement;
  const inp = q("#otp-email") as HTMLInputElement; const wrap = q(".otp-phone.otp-box") as HTMLElement;
  const ics = getComputedStyle(inp), wcs = getComputedStyle(wrap); const ph = getComputedStyle(inp, "::placeholder");
  return {
    viewport: [innerWidth, innerHeight], theme: document.documentElement.dataset.theme, scroll: { client: root.clientHeight, content: root.scrollHeight },
    title: text(q(".ui-welcome-title")), label: text(q('label[for="otp-email"]')),
    field: { value: inp.value, box: box(wrap), inputBox: box(inp), type: inp.type, inputMode: inp.inputMode, ac: inp.autocomplete, cap: inp.autocapitalize, hint: inp.enterKeyHint, spell: inp.spellcheck, placeholder: inp.placeholder,
      phColor: ph.color, phContrast: rgb(ph.color) ? ratio(rgb(ph.color)!.c, bgOf(inp)) : null, size: ics.fontSize, font: ics.fontFamily.split(",")[0], readOnly: inp.readOnly,
      edge: wcs.borderTopColor, edgeW: wcs.borderTopWidth, edgeContrast: ratio(rgb(wcs.borderTopColor)!.c, bgOf(wrap.parentElement)), outline: ics.outlineStyle + " " + ics.outlineColor, opacity: wcs.opacity },
    focused: document.activeElement?.id || document.activeElement?.tagName,
    line: text(q(".ui-signin-line")),
    buttons: [...document.querySelectorAll<HTMLButtonElement>("main.ui-welcome .ui-ways button")].map((b) => { const cs = getComputedStyle(b); const bg = rgb(cs.backgroundColor)!; const fill = bg.a > 0.99 ? bg.c : bgOf(b.parentElement); return { words: (b.textContent || "").trim(), box: box(b), disabled: b.disabled, bg: cs.backgroundColor, color: cs.color, textContrast: ratio(rgb(cs.color)!.c, fill), shadow: cs.boxShadow, opacity: cs.opacity, ariaDisabled: b.getAttribute("aria-disabled") }; }),
    back: !!q(".ui-back"), thali: !!q(".ui-thali"),
  };
});
const shot = async (page: Page, name: string) => { await page.screenshot({ path: `${OUT}/${name}.png` }); };

test("empty, typing, a bad shape, ready", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  facts.empty = await measure(page); await shot(page, "005-empty");
  await field(page).focus(); await page.waitForTimeout(150); facts.focus = await measure(page); await shot(page, "005-focus");
  await field(page).pressSequentially("asha@exa"); await page.waitForTimeout(150); facts.partial = await measure(page); await shot(page, "005-partial");
  await field(page).fill("asha@example"); await page.waitForTimeout(150); facts.badShape = await measure(page); await shot(page, "005-bad-shape");
  await field(page).fill("Asha@Example.com "); await page.waitForTimeout(150); facts.ready = await measure(page); await shot(page, "005-ready");
  await page.locator(".ui-welcome-title").click(); await page.waitForTimeout(150); facts.readyBlur = await measure(page); await shot(page, "005-ready-blur");
  save(); await context.close();
});

test("checking", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { email: { status: 200, body: { ok: true, state: "new" }, delayMs: 3000 } });
  await field(page).fill("asha@example.com"); await page.waitForTimeout(100);
  const before = await measure(page);
  await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(400);
  const m = await measure(page);
  // does the field or Other ways react while checking?
  const otherDisabled = await page.getByRole("button", { name: "Other ways to sign in" }).isDisabled();
  facts.checking = { ...m, buttonsBefore: before.buttons, otherDisabled, fieldEditable: await field(page).isEditable() }; await shot(page, "005-checking");
  await page.getByRole("heading", { name: "Set a password" }).waitFor({ timeout: 6000 }); facts.after = (await measure(page).catch(() => null)) ? "password" : (await page.locator("h2").first().textContent());
  facts.afterTitle = await page.locator(".ui-welcome-title").textContent();
  save(); await context.close();
});

for (const [name, reply] of [["google", { status: 200, body: { ok: true, state: "google" } }],
  ["staff", { status: 403, body: { ok: false, error: "not_a_customer", message: "This email is for GoServe staff. Staff sign in with Google on the staff app." } }],
  ["fault", { status: 502, body: { ok: false, error: "otp_unavailable" } }],
  ["too-many", { status: 429, body: { ok: false, error: "too_many_tries", message: "Too many tries. Wait a few minutes, or use another way." } }]] as const)
  test(`error ${name}`, async ({ browser }) => {
    const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { email: reply });
    await field(page).fill("ravi@example.com"); await page.waitForTimeout(100); const before = await measure(page);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("alert").filter({ hasText: /./ }).waitFor(); await page.waitForTimeout(300);
    const m = await measure(page); facts[`error-${name}`] = { ...m, buttonsBefore: before.buttons.map((b) => b.box), lineBefore: before.line?.box }; await shot(page, `005-error-${name}`);
    if (name === "google") { await field(page).press("End"); await field(page).pressSequentially("x"); await page.waitForTimeout(150); facts.googleAfterTyping = (await measure(page)).line; }
    save(); await context.close();
  });

test("offline", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await page.route("**/functions/v1/otp/email", (r) => r.abort("internetdisconnected"));
  await field(page).fill("asha@example.com"); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("alert").filter({ hasText: /./ }).waitFor(); await page.waitForTimeout(300);
  facts.offline = await measure(page); await shot(page, "005-offline"); save(); await context.close();
});

for (const [name, o] of [["night", { night: true }], ["360x780", { w: 360, h: 780 }], ["360x640", { w: 360, h: 640 }], ["keyboard-412x540", { w: 412, h: 540 }], ["side-844x390", { w: 844, h: 390 }]] as const)
  test(`look ${name}`, async ({ browser }) => {
    const context = await ctx(browser, o as Opt); const page = await context.newPage(); await open(context, page, o as Opt);
    await field(page).pressSequentially("asha@exa"); await page.locator(".ui-welcome-title").click(); await page.waitForTimeout(200);
    facts[name] = await measure(page); await shot(page, `005-${name}`);
    if (name === "night") { await field(page).fill("asha@example.com"); await page.locator(".ui-welcome-title").click(); await page.waitForTimeout(150); facts["night-ready"] = await measure(page); await shot(page, "005-night-ready"); }
    save(); await context.close();
  });

test("long email", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  const long = "ashwini.kumari.srivastava.patna.bihar@example-mail-provider.co.in";
  await field(page).fill(long); await page.locator(".ui-welcome-title").click(); await page.waitForTimeout(150);
  facts.long = { ...(await measure(page)), scrollWidth: await field(page).evaluate((i) => [i.scrollWidth, i.clientWidth]) }; await shot(page, "005-long"); save(); await context.close();
});

test("back, other ways, and the email kept", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await field(page).fill("asha@example.com"); await page.goBack(); await page.waitForTimeout(400);
  const afterBack = await page.locator(".ui-welcome-title").textContent();
  await page.getByRole("button", { name: "Continue with email" }).click(); await page.waitForTimeout(200);
  const keptAfterBack = await field(page).inputValue();
  await page.getByRole("button", { name: "Other ways to sign in" }).click(); await page.waitForTimeout(300);
  const afterOther = await page.locator(".ui-welcome-title").textContent();
  await page.getByRole("button", { name: "Continue with email" }).click(); await page.waitForTimeout(200);
  const keptAfterOther = await field(page).inputValue();
  // the password step, then Change email
  await page.getByRole("button", { name: "Continue" }).click(); await page.getByRole("heading", { name: "Set a password" }).waitFor();
  await page.getByRole("button", { name: "Change email" }).click(); await page.waitForTimeout(200);
  const keptAfterChange = await field(page).inputValue();
  facts.nav = { afterBack, keptAfterBack, afterOther, keptAfterOther, keptAfterChange }; save(); await context.close();
});

test("keyboard order and Enter", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: "block", baseURL: "http://localhost:4181" }); const page = await context.newPage(); const { c } = await open(context, page);
  await page.locator("body").click({ position: { x: 5, y: 5 } }); const order: string[] = [];
  for (let i = 0; i < 6; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => { const a = document.activeElement as HTMLElement; return `${a.tagName}:${(a.id || a.textContent || "").trim().slice(0, 24)}`; })); }
  await field(page).fill("asha@exa"); await field(page).press("Enter"); await page.waitForTimeout(200); const sentOnBad = c.emails.length;
  await field(page).fill("asha@example.com"); await field(page).press("Enter"); await page.getByRole("heading", { name: "Set a password" }).waitFor();
  facts.keyboard = { order, sentOnBadEnter: sentOnBad, sentOnEnter: c.emails.length, sentBody: c.emails[0]?.body }; save(); await context.close();
});
