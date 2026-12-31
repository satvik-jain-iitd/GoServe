// 22 Dec, second run: every board picture of the welcome redrawn with the proposed welcome (CR-0051 A, CR-0052), on the live build (main b841882, :4180).
// The welcome is changed for the picture by newlook.ts (reel photo, captions, bars; mobile only unless the card needs Google). Nothing else is injected,
// except: the dashed touch areas (as before), the moved name for the intro frames (as s001n), and the words named in each test.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import { signinSetup, toMobile, toCode } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { newWelcome, routeImgs } from "./newlook";
const OUT = "/home/claude/work/review/w22"; fs.mkdirSync(OUT, { recursive: true });
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const SIZE = { width: 412, height: 915 };
const F = `${OUT}/facts.json`; const note = (k: string, v: unknown) => { const all = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {}; all[k] = v; fs.writeFileSync(F, JSON.stringify(all, null, 1)); };
const gone = (page: Page) => expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 10000 });
const shot = async (page: Page, n: string, wait = 300) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${OUT}/${n}.png` }); };
const mobileBtn = (page: Page) => page.getByRole("button", { name: "Continue with mobile" });
const google = (page: Page) => page.getByRole("button", { name: "Continue with Google" });
const opened = async (page: Page) => { await page.goto("/customer/"); await expect(mobileBtn(page)).toBeVisible(); await gone(page); await page.waitForTimeout(300); };
const dashed = (page: Page, sel: string) => page.evaluate((sel) => document.querySelectorAll<HTMLElement>(sel).forEach((e) => {
  const r = e.getBoundingClientRect(), a = getComputedStyle(e, "::after"), w = parseFloat(a.width), h = parseFloat(a.height); const d = document.createElement("div");
  d.style.cssText = `position:fixed;left:${r.left + r.width / 2 - w / 2}px;top:${r.top + r.height / 2 - h / 2}px;width:${w}px;height:${h}px;border:2px dashed #B3261E;border-radius:6px;box-sizing:border-box;pointer-events:none;z-index:50`; document.body.append(d);
}), sel);

// ---- SCREEN-001: the first open, frame by frame, ending on the new welcome ----
// [t, name opacity, glide 0..1, rest opacity]
const FRAMES: [number, number, number, number][] = [[0, 0, 0, 0], [0.3, 0.5, 0, 0], [0.6, 1, 0, 0], [1.05, 1, 0.82, 0], [1.3, 1, 1, 0], [1.45, 1, 1, 0.5], [1.6, 1, 1, 1], [5.0, 1, 1, 1]];
const frame = (page: Page, [, o, g, r]: [number, number, number, number]) => page.evaluate(([o, g, r]) => {
  const lock = document.querySelector("main.ui-welcome .ui-lockup") as HTMLElement; lock.style.transform = ""; const b = lock.getBoundingClientRect();
  const cw = Math.min(innerWidth * 0.62, 300), s0 = cw / b.width, dx = innerWidth / 2 - (b.left + b.width / 2), dy = innerHeight / 2 - (b.top + b.height / 2), s = s0 + (1 - s0) * g;
  lock.style.transformOrigin = "center"; lock.style.transform = `translate(${dx * (1 - g)}px, ${dy * (1 - g)}px) scale(${s})`; lock.style.opacity = String(o);
  const chain = new Set<Element>(); for (let e: Element | null = lock; e && e !== document.body; e = e.parentElement) chain.add(e);
  for (const e of chain) for (const k of [...(e.parentElement?.children ?? [])]) if (!chain.has(k) && k !== lock) (k as HTMLElement).style.opacity = String(r);
  const reel = document.querySelector(".ui-welcome-thali")!.getBoundingClientRect();
  return { header: [Math.round(b.width), Math.round(b.left), Math.round(b.top)], centreWidth: Math.round(cw), reel: [Math.round(reel.width), Math.round(reel.height)] };
}, [o, g, r]);
for (const size of [SIZE, { width: 360, height: 640 }]) test(`intro ${size.width}`, async ({ page, context }) => {
  await routeImgs(context); await signinSetup(context, page, { size }); await opened(page);
  for (const f of FRAMES) { await newWelcome(page, { t: Math.max(0, f[0] - 1.6) }); note(`intro${size.width}`, await frame(page, f)); await page.waitForTimeout(80); await page.screenshot({ path: `${OUT}/f${size.width}-t${String(Math.round(f[0] * 100)).padStart(3, "0")}.png` }); }
});

// ---- SCREEN-002: the four live cards on the new welcome ----
test("terms", async ({ page, context }) => { await routeImgs(context); await signinSetup(context, page, { size: SIZE }); await opened(page); await newWelcome(page); await dashed(page, ".ui-welcome-terms a");
  const r = await page.evaluate(() => { const a = document.querySelector(".ui-welcome-terms")!.getBoundingClientRect(), b = document.querySelector(".ui-ways")!.getBoundingClientRect(); return { top: a.top - 70, bottom: b.bottom + 12 }; });
  await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}/nw-terms.png`, clip: { x: 0, y: r.top, width: 412, height: r.bottom - r.top } }); note("terms", r); });
test("google busy", async ({ page, context }) => {
  await routeImgs(context); await signinSetup(context, page, { size: SIZE }); await context.route(/test\.supabase\.co\/auth\/v1\/authorize/, (r) => r.abort("aborted"));
  await opened(page); await newWelcome(page, { ways: "keep" }); await google(page).click(); await page.waitForTimeout(60);
  await page.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }), 500); await newWelcome(page, { ways: "keep" }); await shot(page, "nw-busy", 80);
});
for (const [n, ways, size] of [["nw-line-c", {}, SIZE], ["nw-line-a", { email: false, mobile: false }, SIZE], ["nw-line-c-360", {}, { width: 360, height: 640 }]] as const) test(n, async ({ page, context }) => {
  await routeImgs(context); await signinSetup(context, page, { ...ways, size }); await page.goto("/customer/"); await expect(google(page)).toBeVisible(); await gone(page);
  await newWelcome(page, { ways: "keep" }); await context.setOffline(true); await google(page).click(); await expect(page.getByRole("alert")).toHaveText("No internet. Connect and tap again."); await newWelcome(page, { ways: "keep" }); await shot(page, n);
});
test("lost", async ({ page, context }) => {
  await routeImgs(context); const net = await setup(context, page); net.state.otpLogin = true;
  await context.route("https://test.supabase.co/functions/v1/otp/ready", (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify({ ok: true, ready: true }) }));
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.getByRole("button", { name: /View bill/ }).click(); await page.getByLabel("Phone").fill("9876543210");
  net.state.anonymous = true;
  await page.evaluate(() => { localStorage.setItem("gs-device-user", "owner"); for (const k of Object.keys(localStorage)) if (k.startsWith("sb-")) localStorage.removeItem(k); });
  await page.getByRole("button", { name: /Place order/ }).click(); await page.locator(".ui-welcome-note").waitFor(); await page.waitForTimeout(600);
  note("lostWays", await page.locator(".ui-ways button").allInnerTexts()); await newWelcome(page); await shot(page, "nw-lost", 300);
});

// ---- what CR-0052 touches on the number and code steps ----
test("number step", async ({ page, context }) => {
  await signinSetup(context, page, { size: SIZE }); await toMobile(page); await gone(page); await shot(page, "dep-number-now", 500);
  note("numberOthers", await page.getByRole("button", { name: "Other ways to sign in" }).count());
  await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if ((b.textContent || "").trim() === "Other ways to sign in") b.remove(); }); await shot(page, "dep-number", 200);
});
test("code step", async ({ page, context }) => {
  await signinSetup(context, page, { size: SIZE }); await toCode(page); await shot(page, "dep-code-now", 600);
  note("codeSub", await page.locator(".ui-welcome-sub").innerText());
  await page.evaluate(() => { const s = document.querySelector(".ui-welcome-sub") as HTMLElement; s.innerHTML = "Test phase: no SMS is sent to +91 9876543210.<br>Enter the test code."; const w = document.querySelector(".ui-code-wait") as HTMLElement | null; if (w) w.style.visibility = "hidden"; });
  await shot(page, "dep-code", 200);
});

// ---- the admin app: where the welcome photos and the three ways are set (proposed rows built from the app's own classes) ----
test("admin", async ({ page, context }) => {
  await routeImgs(context); const net = await setup(context, page); net.state.admin = true; net.state.otpLogin = true; await page.goto("/admin/"); await page.getByRole("button", { name: "Settings", exact: true }).click(); await page.waitForTimeout(500);
  await page.evaluate(() => { const rows = [...document.querySelectorAll("button.ui-row")]; const login = rows.find((r) => /Login/.test(r.textContent || ""))!;
    (login.querySelector(".ui-row-sub") as HTMLElement).textContent = "Mobile on · email off · Google off";
    const n = login.cloneNode(true) as HTMLElement; (n.querySelector("b") as HTMLElement).textContent = "Welcome photos"; (n.querySelector(".ui-row-sub") as HTMLElement).textContent = "4 photos · a new one every 3.2 s"; n.id = "rv-new"; login.before(n); });
  await shot(page, "ad-list", 200);
  await page.getByRole("button", { name: /^Login/ }).click(); await page.waitForTimeout(500);
  await page.evaluate(() => { const rows = [...document.querySelectorAll(".ui-row-static")] as HTMLElement[]; const [phone, email] = rows;
    (phone.querySelector("b") as HTMLElement).textContent = "Mobile number"; (phone.querySelector(".ui-row-sub") as HTMLElement).textContent = "Sign in with a code to the mobile number. Test phase: the test code, no SMS.";
    (email.querySelector("b") as HTMLElement).textContent = "Email"; (email.querySelector(".ui-row-sub") as HTMLElement).textContent = "Sign in with an email and a password.";
    const g = email.cloneNode(true) as HTMLElement; (g.querySelector("b") as HTMLElement).textContent = "Google"; (g.querySelector(".ui-row-sub") as HTMLElement).textContent = "Continue with Google. Shows by itself if no other way is ready."; email.after(g);
    const p = document.createElement("p"); p.className = "ui-row-sub"; p.style.cssText = "padding: 14px 0 0"; p.textContent = "The welcome shows only the ways that are on. At least one is always on."; g.after(p); });
  const sw = page.locator(".ui-row-static input.ui-switch").first(); if (!(await sw.isChecked())) await sw.evaluate((e: HTMLInputElement) => { e.checked = true; });
  await shot(page, "ad-login", 300);
  await page.evaluate(() => { (document.querySelector(".ui-head h1") as HTMLElement).textContent = "Welcome photos"; const g = document.querySelector("section.ui-group") as HTMLElement;
    const cap = [["Tadka, the moment you order", "Cooked fresh in a kitchen near you", "reel-tadka-p-720"], ["Rotis, puffed on the flame", "Made when you order, not before", "reel-roti-p-720"], ["Dal, poured hot", "Packed while it is still steaming", "reel-dal-p-720"], ["Packed, and on its way", "Hot at your door in about 20 minutes", "reel-lid-p-720"]];
    g.innerHTML = `<p class="ui-row-sub" style="padding: 12px 0 4px">The customer sees these on the welcome, in this order, a new one every 3.2 s. Tall photos work best (4 : 5).</p>` + cap.map((c, i) => `<div class="ui-row ui-row-static" style="align-items: center; gap: 12px; padding: 10px 0">
      <img src="/rv/${c[2]}.webp" alt="" style="width: 64px; height: 80px; object-fit: cover; border-radius: 8px; flex: none">
      <span class="ui-row-label" style="flex: 1; min-width: 0"><b>${i + 1}. ${c[0]}</b><span class="ui-row-sub">${c[1]}</span></span>
      <button class="ui-btn ghost" style="min-height: 44px; padding: 0 14px; flex: none">Change</button></div>`).join("") +
      `<p class="ui-row-sub" style="padding: 14px 0 10px">Hold a row to move it. Changes show on every phone at its next open.</p><button class="ui-btn ghost big" style="width: 100%">Add a photo (up to 6)</button>`; });
  await page.waitForFunction(() => [...document.images].every((i) => i.complete)); await shot(page, "ad-photos", 300);
});

// ---- CR-0051: the reel itself, five moments, Night and the short phone ----
test("reel 412", async ({ page, context }) => { await routeImgs(context); await signinSetup(context, page, { size: SIZE }); await opened(page);
  for (const [n, t] of [["r412-1", 1.0], ["r412-2", 3.4], ["r412-3", 6.05], ["r412-4", 6.6], ["r412-5", 9.8]] as const) { await newWelcome(page, { t }); await shot(page, n, 80); } });
test("reel night", async ({ page, context }) => { await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } }); await routeImgs(context); await signinSetup(context, page, { size: SIZE }); await opened(page); await newWelcome(page, { t: 1.0 }); await shot(page, "r412-night", 80); });
test("reel 360", async ({ page, context }) => { const size = { width: 360, height: 640 }; await routeImgs(context); await signinSetup(context, page, { size }); await opened(page); await newWelcome(page, { t: 1.0 }); await shot(page, "r360-1", 80); });
test("google only", async ({ page, context }) => { await routeImgs(context); await signinSetup(context, page, { email: false, mobile: false, size: SIZE }); await page.goto("/customer/"); await expect(google(page)).toBeVisible(); await gone(page); await newWelcome(page, { ways: "keep" }); await shot(page, "nw-google-only", 200); });
