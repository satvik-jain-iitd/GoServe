// SCREEN-004 Sign in · 6 digit code: pictures and measured facts from the UNTOUCHED build (:4181). Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s004"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
type Opt = { w?: number; h?: number; night?: boolean; clock?: boolean };
const ctx = (b: Browser, o: Opt = {}) => b.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
async function open(context: BrowserContext, page: Page, o: Opt = {}, initial: object = {}) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  if (o.clock) await page.clock.install();
  const s = await signinSetup(context, page, { size: { width: o.w ?? 412, height: o.h ?? 915 } }, initial as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210");
  await page.getByRole("button", { name: "Send code" }).click(); await page.getByRole("heading", { name: "Enter the 6 digit code" }).waitFor();
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
  return s;
}
const measure = (page: Page) => page.evaluate(() => {
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e: Element | null): number[] => { for (let n: Element | null = e; n; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.99) return b.c; } return [255, 255, 255]; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const box = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  const text = (e: Element | null) => { if (!e) return null; const cs = getComputedStyle(e); return { words: (e.textContent || "").trim(), box: box(e), size: cs.fontSize, weight: cs.fontWeight, color: cs.color, contrast: ratio(rgb(cs.color)!.c, bgOf(e)), role: e.getAttribute("role"), tag: e.tagName, disabled: (e as HTMLButtonElement).disabled ?? null, deco: cs.textDecorationLine }; };
  const q = (s: string) => document.querySelector(s);
  const root = q("main.ui-welcome") as HTMLElement;
  const boxes = [...document.querySelectorAll<HTMLInputElement>(".otp-boxes input")].map((i) => { const cs = getComputedStyle(i); return { v: i.value, box: box(i), border: cs.borderTopColor, bw: cs.borderTopWidth, edge: ratio(rgb(cs.borderTopColor)!.c, bgOf(i.parentElement)), size: cs.fontSize, disabled: i.disabled, opacity: cs.opacity, bg: cs.backgroundColor, ac: i.autocomplete, im: i.inputMode, label: i.getAttribute("aria-label") }; });
  return {
    viewport: [innerWidth, innerHeight], theme: document.documentElement.dataset.theme, scroll: { client: root.clientHeight, content: root.scrollHeight },
    title: text(q(".ui-welcome-title")), sub: text(q(".ui-welcome-sub")), boxes, focused: (document.activeElement as HTMLElement)?.getAttribute("aria-label") ?? document.activeElement?.tagName,
    row: [...document.querySelectorAll(".ui-code-row > *")].map(text), line: text(q(".ui-signin-line")),
    buttons: [...document.querySelectorAll<HTMLButtonElement>("main.ui-welcome .ui-ways button")].map((b) => { const cs = getComputedStyle(b); const bg = rgb(cs.backgroundColor)!; const fill = bg.a > 0.99 ? bg.c : bgOf(b.parentElement); return { words: (b.textContent || "").trim(), box: box(b), disabled: b.disabled, bg: cs.backgroundColor, color: cs.color, textContrast: ratio(rgb(cs.color)!.c, fill), shadow: cs.boxShadow }; }),
    back: !!q(".ui-back"), thali: !!q(".ui-thali"),
  };
});
const shot = async (page: Page, name: string) => { await page.screenshot({ path: `${OUT}/${name}.png` }); };
const WRONG = { status: 200, body: { ok: false, error: "wrong_code", message: "That code is not right." } };

test("empty, typing, full", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  facts.empty = await measure(page); await shot(page, "004-empty");
  await page.getByLabel("Digit 1").focus(); await page.waitForTimeout(150); facts.focus = await measure(page); await shot(page, "004-focus");
  await page.getByLabel("Digit 1").pressSequentially("123"); await page.waitForTimeout(150); facts.partial = await measure(page); await shot(page, "004-partial");
  await page.getByLabel("Digit 4").pressSequentially("456"); await page.waitForTimeout(250); facts.full = await measure(page); await shot(page, "004-full");
  // a paste of the whole code in the first box
  for (let i = 6; i >= 1; i--) await page.getByLabel(`Digit ${i}`).fill("");
  await page.getByLabel("Digit 1").fill("654321"); await page.waitForTimeout(150); facts.pasted = (await measure(page)).boxes.map((b) => b.v).join("");
  save(); await context.close();
});

test("checking, then signed in", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210", user_id: "x" }, delayMs: 3000 } });
  await page.getByLabel("Digit 1").pressSequentially("123456"); await page.waitForTimeout(100);
  const t0 = Date.now(); const auto = await page.getByRole("button", { name: /Checking/ }).count();
  if (!auto) await page.getByRole("button", { name: "Verify" }).click();
  await page.waitForTimeout(400); facts.checking = { ...(await measure(page)), autoSubmit: auto > 0, after: Date.now() - t0 }; await shot(page, "004-checking");
  save(); await context.close();
});

for (const [name, reply] of [["wrong", WRONG], ["expired", { status: 200, body: { ok: false, error: "code_expired", message: "That code has expired. Tap Resend code." } }],
  ["too-many", { status: 429, body: { ok: false, error: "too_many_tries", message: "Too many tries. Wait a few minutes, or use another way." } }], ["fault", { status: 502, body: { ok: false, error: "otp_unavailable" } }]] as const)
  test(`error ${name}`, async ({ browser }) => {
    const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { verify: reply });
    const before = await measure(page);
    await page.getByLabel("Digit 1").pressSequentially("123456"); await page.waitForTimeout(100);
    if (await page.getByRole("button", { name: "Verify" }).isEnabled()) await page.getByRole("button", { name: "Verify" }).click();
    await page.getByRole("alert").filter({ hasText: /./ }).waitFor(); await page.waitForTimeout(300);
    const m = await measure(page); facts[`error-${name}`] = { ...m, buttonsBefore: before.buttons.map((b) => b.box), rowBefore: before.row.map((r) => r?.box) }; await shot(page, `004-error-${name}`); save(); await context.close();
  });

test("offline verify", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await page.route("**/functions/v1/otp/verify", (r) => r.abort("internetdisconnected"));
  await page.getByLabel("Digit 1").pressSequentially("123456"); await page.waitForTimeout(100);
  if (await page.getByRole("button", { name: "Verify" }).isEnabled()) await page.getByRole("button", { name: "Verify" }).click();
  await page.waitForTimeout(1500); facts.offline = await measure(page); await shot(page, "004-offline"); save(); await context.close();
});

test("timer and resend", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, { clock: true });
  facts.timer0 = (await measure(page)).row;
  await page.clock.runFor(10000); await page.waitForTimeout(100); facts.timer10 = (await measure(page)).row;
  await page.clock.runFor(21000); await page.waitForTimeout(150); facts.resend = await measure(page); await shot(page, "004-resend");
  await page.getByRole("button", { name: "Resend code" }).click(); await page.waitForTimeout(300); facts.afterResend = (await measure(page)).row;
  save(); await context.close();
});

for (const [name, o] of [["night", { night: true }], ["360x780", { w: 360, h: 780 }], ["360x640", { w: 360, h: 640 }], ["keyboard-412x540", { w: 412, h: 540 }], ["side-844x390", { w: 844, h: 390 }]] as const)
  test(`look ${name}`, async ({ browser }) => {
    const context = await ctx(browser, o as Opt); const page = await context.newPage(); await open(context, page, o as Opt);
    await page.getByLabel("Digit 1").pressSequentially("123"); await page.waitForTimeout(200);
    facts[name] = await measure(page); await shot(page, `004-${name}`); save(); await context.close();
  });

test("back and change number", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await page.getByLabel("Digit 1").pressSequentially("12"); await page.goBack(); await page.waitForTimeout(400);
  const afterBack = await page.evaluate(() => (document.querySelector(".ui-welcome-title")?.textContent || "").trim()); const kept = await page.getByLabel("Mobile").inputValue().catch(() => null);
  await page.getByRole("button", { name: "Send code" }).click(); await page.getByRole("heading", { name: "Enter the 6 digit code" }).waitFor();
  const digitsAfter = await page.locator(".otp-boxes input").evaluateAll((a) => a.map((i) => (i as HTMLInputElement).value).join(""));
  await page.getByRole("button", { name: "Change number" }).click(); await page.waitForTimeout(300);
  const afterChange = await page.evaluate(() => (document.querySelector(".ui-welcome-title")?.textContent || "").trim());
  facts.nav = { afterBack, keptNumber: kept, digitsAfterReturn: digitsAfter, afterChange }; save(); await context.close();
});

test("keyboard order and wrong code focus", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: "block", baseURL: "http://localhost:4181" }); const page = await context.newPage(); await open(context, page, {}, { verify: WRONG });
  await page.locator("body").click({ position: { x: 5, y: 5 } }); const order: string[] = [];
  for (let i = 0; i < 10; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => { const a = document.activeElement as HTMLElement; return `${a.tagName}:${(a.getAttribute("aria-label") || a.textContent || "").trim().slice(0, 24)}`; })); }
  await page.getByLabel("Digit 1").pressSequentially("123456"); await page.waitForTimeout(100);
  if (await page.getByRole("button", { name: "Verify" }).isEnabled()) await page.getByRole("button", { name: "Verify" }).click();
  await page.getByRole("alert").filter({ hasText: /./ }).waitFor(); await page.waitForTimeout(300);
  const focusAfter = await page.evaluate(() => (document.activeElement as HTMLElement)?.getAttribute("aria-label")); const left = await page.locator(".otp-boxes input").evaluateAll((a) => a.map((i) => (i as HTMLInputElement).value).join(""));
  await page.getByLabel("Digit 1").pressSequentially("1"); const lineAfterType = await page.locator(".ui-signin-line").textContent();
  facts.keyboard = { order, focusAfterWrong: focusAfter, digitsAfterWrong: left, lineAfterTyping: lineAfterType }; save(); await context.close();
});
