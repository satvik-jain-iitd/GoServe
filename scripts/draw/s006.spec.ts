// SCREEN-006 Sign in · password: pictures and measured facts from the UNTOUCHED build (:4181). Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s006"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
type Opt = { w?: number; h?: number; night?: boolean };
const ctx = (b: Browser, o: Opt = {}) => b.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
const HAS = { email: { status: 200, body: { ok: true, state: "password" } } };
async function open(context: BrowserContext, page: Page, o: Opt = {}, initial: object = {}, email = "asha@example.com") {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  const s = await signinSetup(context, page, { size: { width: o.w ?? 412, height: o.h ?? 915 } }, initial as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with email" }).click();
  await page.getByLabel("Email", { exact: true }).fill(email); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("heading", { name: /Set a password|Enter your password/ }).waitFor();
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
  return s;
}
const pw = (page: Page) => page.getByLabel("Password", { exact: true });
const measure = (page: Page) => page.evaluate(() => {
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e: Element | null): number[] => { for (let n: Element | null = e; n; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.99) return b.c; } return [255, 255, 255]; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const box = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  const text = (e: Element | null) => { if (!e) return null; const cs = getComputedStyle(e); return { words: (e.textContent || "").trim(), box: box(e), size: cs.fontSize, weight: cs.fontWeight, color: cs.color, contrast: ratio(rgb(cs.color)!.c, bgOf(e)), role: e.getAttribute("role"), align: cs.textAlign }; };
  const q = (s: string) => document.querySelector(s);
  const root = q("main.ui-welcome") as HTMLElement;
  const inp = q("#otp-password") as HTMLInputElement; const wrap = q(".otp-box.ui-pw") as HTMLElement;
  const ics = getComputedStyle(inp), wcs = getComputedStyle(wrap);
  return {
    viewport: [innerWidth, innerHeight], theme: document.documentElement.dataset.theme, scroll: { client: root.clientHeight, content: root.scrollHeight },
    title: text(q(".ui-welcome-title")), sub: text(q(".ui-welcome-sub")), label: text(q('label[for="otp-password"]')),
    field: { len: inp.value.length, type: inp.type, ac: inp.autocomplete, hint: inp.enterKeyHint, cap: inp.autocapitalize, placeholder: inp.placeholder, box: box(wrap), size: ics.fontSize, readOnly: inp.readOnly,
      edge: wcs.borderTopColor, edgeW: wcs.borderTopWidth, edgeContrast: ratio(rgb(wcs.borderTopColor)!.c, bgOf(wrap.parentElement)), username: (q('input[name="username"]') as HTMLInputElement)?.value },
    show: text(q(".ui-pw-show")), focused: document.activeElement?.id || document.activeElement?.tagName,
    row: [...document.querySelectorAll(".ui-code-row > *")].map(text), line: text(q(".ui-signin-line")),
    buttons: [...document.querySelectorAll<HTMLButtonElement>("main.ui-welcome .ui-ways button")].map((b) => { const cs = getComputedStyle(b); const bg = rgb(cs.backgroundColor)!; const fill = bg.a > 0.99 ? bg.c : bgOf(b.parentElement); return { words: (b.textContent || "").trim(), box: box(b), disabled: b.disabled, bg: cs.backgroundColor, color: cs.color, textContrast: ratio(rgb(cs.color)!.c, fill), shadow: cs.boxShadow }; }),
    back: !!q(".ui-back"), allButtons: [...document.querySelectorAll("main.ui-welcome button")].map((b) => (b.textContent || "").trim()),
  };
});
const shot = async (page: Page, name: string) => { await page.screenshot({ path: `${OUT}/${name}.png` }); };

test("new: empty, typing, ready, shown", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  facts.newEmpty = await measure(page); await shot(page, "006-new-empty");
  await pw(page).focus(); await page.waitForTimeout(150); facts.newFocus = await measure(page);
  await pw(page).pressSequentially("kitch"); await page.waitForTimeout(150); facts.newShort = await measure(page); await shot(page, "006-new-short");
  await pw(page).pressSequentially("en-door-42"); await page.waitForTimeout(150); facts.newReady = await measure(page); await shot(page, "006-new-ready");
  await page.getByRole("button", { name: "Show" }).click(); await page.waitForTimeout(150); facts.newShown = await measure(page); await shot(page, "006-new-shown");
  facts.showFocusAfterTap = await page.evaluate(() => document.activeElement?.id || (document.activeElement as HTMLElement)?.textContent);
  save(); await context.close();
});

test("has a password: empty, typed", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, HAS);
  facts.oldEmpty = await measure(page); await shot(page, "006-old-empty");
  await pw(page).pressSequentially("old"); await page.waitForTimeout(150); facts.oldTyped = await measure(page); await shot(page, "006-old-typed");
  save(); await context.close();
});

test("checking", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { signup: { status: 200, body: { ok: true, signed_in: true, session: { access_token: "x.y.z", refresh_token: "r2", expires_in: 3600 } }, delayMs: 3000 } });
  await pw(page).fill("kitchen-door-42"); await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(400);
  facts.checking = { ...(await measure(page)), fieldEditable: await pw(page).isEditable(), changeEnabled: await page.getByRole("button", { name: "Change email" }).isEnabled(), showEnabled: await page.getByRole("button", { name: /Show|Hide/ }).isEnabled() };
  await shot(page, "006-checking"); save(); await context.close();
});

for (const [name, init] of [
  ["wrong", { ...HAS, password: { status: 400, body: { code: "invalid_credentials", error: "invalid_grant", error_description: "Invalid login credentials" } } }],
  ["too-many", { ...HAS, password: { status: 429, body: { code: "over_request_rate_limit", error: "too_many" } } }],
  ["in-use", { signup: { status: 409, body: { ok: false, error: "email_in_use", message: "This email already has a GoServe account. Enter its password." } } }],
] as const)
  test(`error ${name}`, async ({ browser }) => {
    const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, init);
    await pw(page).fill(name === "in-use" ? "kitchen-door-42" : "wrong-one"); const before = await measure(page);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("alert").filter({ hasText: /./ }).waitFor(); await page.waitForTimeout(300);
    const m = await measure(page); facts[`error-${name}`] = { ...m, buttonsBefore: before.buttons.map((b) => b.box), rowBefore: before.row.map((r) => r?.box) }; await shot(page, `006-error-${name}`);
    if (name === "wrong") { await pw(page).press("End"); await pw(page).pressSequentially("x"); await page.waitForTimeout(150); facts.wrongAfterTyping = (await measure(page)).line; }
    save(); await context.close();
  });

test("offline", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, HAS);
  await page.route("**/auth/v1/token**", (r) => r.abort("internetdisconnected"));
  await pw(page).fill("old-pass"); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("alert").filter({ hasText: /./ }).waitFor(); await page.waitForTimeout(300);
  facts.offline = await measure(page); await shot(page, "006-offline"); save(); await context.close();
});

for (const [name, o] of [["night", { night: true }], ["360x780", { w: 360, h: 780 }], ["360x640", { w: 360, h: 640 }], ["keyboard-412x540", { w: 412, h: 540 }], ["side-844x390", { w: 844, h: 390 }]] as const)
  test(`look ${name}`, async ({ browser }) => {
    const context = await ctx(browser, o as Opt); const page = await context.newPage(); await open(context, page, o as Opt);
    await pw(page).pressSequentially("kitch"); await page.locator(".ui-welcome-title").click(); await page.waitForTimeout(200);
    facts[name] = await measure(page); await shot(page, `006-${name}`); save(); await context.close();
  });

test("long email in the line under the title", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage();
  await open(context, page, {}, {}, "ashwini.kumari.srivastava.patna.bihar@example-mail-provider.co.in");
  facts.long = await measure(page); await shot(page, "006-long"); save(); await context.close();
});

test("cursor on open, Back and Change email, Enter key", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); const { c } = await open(context, page, {}, { signup: { status: 200, body: { ok: true, signed_in: true, session: { access_token: "x.y.z", refresh_token: "r2", expires_in: 3600 } }, delayMs: 1500 } });
  const focusOnOpen = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
  await pw(page).fill("kitch"); await pw(page).press("Enter"); await page.waitForTimeout(200); const sentShort = c.signups.length;
  await pw(page).fill("kitchen-door-42"); await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(200);
  await page.goBack(); await page.waitForTimeout(400); const afterBack = (await page.locator(".ui-welcome-title").textContent())?.trim();
  await page.waitForTimeout(1600); const afterAnswer = (await page.locator(".ui-welcome-title").count()) ? (await page.locator(".ui-welcome-title").textContent())?.trim() : "(left the sign-in)";
  facts.nav = { focusOnOpen, sentOnShortEnter: sentShort, afterBackWhileChecking: afterBack, afterAnswerArrived: afterAnswer, emailField: await page.getByLabel("Email", { exact: true }).inputValue().catch(() => null) };
  save(); await context.close();
});
