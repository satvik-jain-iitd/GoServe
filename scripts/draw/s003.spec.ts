// SCREEN-003 Sign in · mobile number: pictures and measured facts from the UNTOUCHED build (:4181). Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s003"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
type Opt = { w?: number; h?: number; night?: boolean; reduce?: boolean };
const ctx = (b: Browser, o: Opt = {}) => b.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true, reducedMotion: o.reduce ? "reduce" : "no-preference" });
async function open(context: BrowserContext, page: Page, o: Opt = {}, initial: object = {}) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  const s = await signinSetup(context, page, { size: { width: o.w ?? 412, height: o.h ?? 915 } }, initial as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
  return s;
}
const measure = (page: Page) => page.evaluate(() => {
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e: Element | null): number[] => { for (let n: Element | null = e; n; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.99) return b.c; } return [255, 255, 255]; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const box = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  const text = (e: Element | null) => { if (!e) return null; const cs = getComputedStyle(e); return { words: (e.textContent || "").trim(), box: box(e), size: cs.fontSize, weight: cs.fontWeight, color: cs.color, contrast: ratio(rgb(cs.color)!.c, bgOf(e)), role: e.getAttribute("role"), cls: e.className }; };
  const q = (s: string) => document.querySelector(s);
  const input = q("#otp-phone") as HTMLInputElement; const ph = getComputedStyle(input, "::placeholder");
  const fieldBox = q(".otp-phone.otp-box")!; const fcs = getComputedStyle(fieldBox);
  const root = q("main.ui-welcome") as HTMLElement;
  return {
    viewport: [innerWidth, innerHeight], theme: document.documentElement.dataset.theme, scroll: { client: root.clientHeight, content: root.scrollHeight },
    title: text(q(".ui-welcome-title")), label: text(q('label[for="otp-phone"]')), field: { box: box(fieldBox), border: fcs.borderTopColor, borderW: fcs.borderTopWidth, edgeContrast: ratio(rgb(fcs.borderTopColor)!.c, bgOf(fieldBox.parentElement)) },
    input: { value: input.value, type: input.type, inputMode: input.inputMode, autocomplete: input.autocomplete, placeholder: input.placeholder, size: getComputedStyle(input).fontSize, phColor: ph.color, phContrast: ratio(rgb(ph.color)!.c, bgOf(fieldBox)), focused: document.activeElement === input },
    line: text(q(".ui-signin-line")), buttons: [...document.querySelectorAll<HTMLButtonElement>("main.ui-welcome button")].map((b) => { const cs = getComputedStyle(b); const bg = rgb(cs.backgroundColor)!; const fill = bg.a > 0.99 ? bg.c : bgOf(b.parentElement); return { words: (b.textContent || "").trim(), box: box(b), disabled: b.disabled, bg: cs.backgroundColor, color: cs.color, textContrast: ratio(rgb(cs.color)!.c, fill), opacity: cs.opacity }; }),
    thali: !!q(".ui-thali"), terms: !!q(".ui-welcome-terms"), kicker: (q(".ui-welcome-kicker")?.textContent || "").trim(), back: !!q(".ui-back"), headings: [...document.querySelectorAll("h1, h2")].map((h) => (h.textContent || h.querySelector("img")?.getAttribute("alt") || "").trim()),
  };
});
const shot = async (page: Page, name: string) => { await page.screenshot({ path: `${OUT}/${name}.png` }); };

test("empty, focus, partial, full, pasted", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  facts.empty = await measure(page); await shot(page, "003-empty");
  await page.getByLabel("Mobile").focus(); await page.waitForTimeout(150); facts.focus = await measure(page); await shot(page, "003-focus");
  await page.getByLabel("Mobile").pressSequentially("98765"); await page.waitForTimeout(150); facts.partial = await measure(page); await shot(page, "003-partial");
  await page.getByLabel("Mobile").pressSequentially("43210"); await page.waitForTimeout(200); facts.full = await measure(page); await shot(page, "003-full");
  await page.getByLabel("Mobile").fill(""); await page.getByLabel("Mobile").fill("+91 98765-43210"); await page.waitForTimeout(150); facts.pasted = { value: await page.getByLabel("Mobile").inputValue() };
  await page.getByLabel("Mobile").fill("98765432109"); facts.eleven = { value: await page.getByLabel("Mobile").inputValue() };
  save(); await context.close();
});

test("sending, sent", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { send: { status: 200, body: { ok: true, expires_in_s: 600 }, delayMs: 3000 } });
  await page.getByLabel("Mobile").fill("9876543210"); await page.getByRole("button", { name: "Send code" }).click(); await page.waitForTimeout(400);
  facts.sending = await measure(page); await shot(page, "003-sending");
  await page.getByRole("heading", { name: "Enter the 6 digit code" }).waitFor({ timeout: 6000 }); facts.sentTo = (await page.locator(".ui-welcome-sub").textContent())?.trim(); save(); await context.close();
});

for (const [name, reply] of [["fault", { status: 502, body: { ok: false, error: "otp_unavailable" } }], ["too-many", { status: 429, body: { ok: false, error: "too_many_sends", message: "Too many codes. Try again in a few minutes." } }], ["staff", { status: 200, body: { ok: false, error: "staff_number", message: "This number signs in on a GoServe staff app with Google. Use another number." } }]] as const)
  test(`error ${name}`, async ({ browser }) => {
    const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { send: reply });
    await page.getByLabel("Mobile").fill("9876543210"); const before = await measure(page); await page.getByRole("button", { name: "Send code" }).click(); await page.getByRole("alert").waitFor(); await page.waitForTimeout(200);
    const m = await measure(page); facts[`error-${name}`] = { ...m, buttonsBefore: before.buttons.map((b) => b.box) }; await shot(page, `003-error-${name}`); save(); await context.close();
  });

test("offline send", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await page.getByLabel("Mobile").fill("9876543210"); await page.route("**/functions/v1/otp/send", (r) => r.abort("internetdisconnected")); await page.getByRole("button", { name: "Send code" }).click(); await page.waitForTimeout(1500);
  facts.offline = await measure(page); await shot(page, "003-offline"); save(); await context.close();
});

for (const [name, o] of [["night", { night: true }], ["360x780", { w: 360, h: 780 }], ["360x640", { w: 360, h: 640 }], ["keyboard-412x540", { w: 412, h: 540 }], ["side-844x390", { w: 844, h: 390 }]] as const)
  test(`look ${name}`, async ({ browser }) => {
    const context = await ctx(browser, o as Opt); const page = await context.newPage(); await open(context, page, o as Opt);
    if (name.startsWith("keyboard")) await page.getByLabel("Mobile").focus();
    await page.getByLabel("Mobile").pressSequentially("98765"); await page.waitForTimeout(200);
    facts[name] = await measure(page); await shot(page, `003-${name}`); save(); await context.close();
  });

test("back and other ways", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await page.getByLabel("Mobile").fill("98765"); await page.goBack(); await page.waitForTimeout(400);
  const afterBack = await page.evaluate(() => (document.querySelector(".ui-welcome-title")?.textContent || "").trim());
  await page.getByRole("button", { name: "Continue with mobile" }).click(); const kept = await page.getByLabel("Mobile").inputValue();
  await page.getByRole("button", { name: "Other ways to sign in" }).click(); await page.waitForTimeout(300); const afterOther = await page.evaluate(() => (document.querySelector(".ui-welcome-title")?.textContent || "").trim());
  facts.nav = { afterBack, keptOnReturn: kept, afterOther }; save(); await context.close();
});

test("keyboard order", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: "block", baseURL: "http://localhost:4181" }); const page = await context.newPage(); await open(context, page);
  await page.getByLabel("Mobile").fill("9876543210"); await page.locator("body").click({ position: { x: 5, y: 5 } }); const order: string[] = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => { const a = document.activeElement as HTMLElement; return `${a.tagName}:${(a.getAttribute("aria-label") || a.textContent || (a as HTMLInputElement).id || "").trim().slice(0, 30)}`; })); }
  await page.getByLabel("Mobile").focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(800); facts.keyboard = { order, enterSends: await page.getByRole("heading", { name: "Enter the 6 digit code" }).count() > 0 }; save(); await context.close();
});
