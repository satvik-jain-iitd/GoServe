// Research round, 23 Dec: today's picture and the proposed picture of screens 001, 002, 003, 007, 009 and 011.
// Today: the live source (main b841882) built with the test keys and served on :4180. Proposed: the same build, changed only for the picture. Nothing in the app is changed.
import { test, expect, type Page } from "@playwright/test";
import { setup, order, typePlace } from "/home/claude/goserve/app/tests/e2e/helpers";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const OUT = "/home/claude/work/review/rr";
const shot = async (page: Page, n: string, wait = 250) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${OUT}/${n}.png` }); };
const TILE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64");
const GEO = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sample Road, Sampletown, Sample State 900001", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };

test("001", async ({ page, context }) => {
  await setup(context, page); await context.route("**/auth/v1/user*", async () => { await new Promise(() => undefined); });
  await page.goto("/customer/"); await page.waitForTimeout(900); await shot(page, "t-001");
  await page.evaluate(() => { const r = (document.querySelector(".ui-start .ui-logo") as HTMLElement).getBoundingClientRect();
    const d = document.createElement("div"); d.id = "rr"; d.style.cssText = `position:fixed;left:0;right:0;top:${r.bottom + 16}px;text-align:center;display:flex;flex-direction:column;gap:6px;align-items:center;z-index:99999`;
    d.innerHTML = '<p class="ui-kicker">Hot meals from our kitchen for you in 20 mins</p>'; document.body.append(d); });
  await shot(page, "e-001a");
  await page.evaluate(() => { document.getElementById("rr")!.innerHTML = '<p class="ui-kicker">Serving at</p><p style="margin:0;font-size:18px;font-weight:700;color:var(--md-on-background)">Sample Garden Colony</p><p class="ui-kicker" style="margin-top:6px">Hauz Khas Kitchen cooks for you now</p>'; });
  await shot(page, "e-001b");
});

test("002 and 003", async ({ page, context }) => {
  await signinSetup(context, page, { size: { width: 412, height: 915 } }, {} as never); await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700);
  await shot(page, "t-002");
  await page.evaluate(() => { const k = document.querySelector(".ui-welcome-kicker") as HTMLElement; const p = k.cloneNode() as HTMLElement; p.id = "rr-k"; p.style.marginTop = "4px"; p.textContent = "One price. One delivery charge. Nothing hidden."; k.after(p);
    const terms = document.querySelector(".ui-welcome-terms") as HTMLElement; const b = document.createElement("button"); b.type = "button"; b.className = "ui-link"; b.id = "rr-l"; b.style.cssText = "display:block;margin:auto auto 10px;font-size:15px;font-weight:600"; b.textContent = "See today's menu first"; terms.style.marginTop = "0"; terms.before(b); });
  await shot(page, "e-002");
  await page.reload(); await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210"); await page.waitForTimeout(300); await shot(page, "t-003");
  await page.evaluate(() => { const i = document.getElementById("otp-phone") as HTMLInputElement; const r = i.getBoundingClientRect(); i.style.paddingLeft = "64px"; i.style.paddingRight = "48px";
    const pre = document.createElement("span"); pre.textContent = "+91"; pre.style.cssText = `position:fixed;left:${r.left + 1}px;top:${r.top + 9}px;height:${r.height - 18}px;width:50px;display:flex;align-items:center;justify-content:center;font-family:var(--gs-font-mono);font-size:16px;color:var(--gs-text-muted);border-right:1px solid var(--md-outline)`;
    const x = document.createElement("span"); x.style.cssText = `position:fixed;left:${r.right - 38}px;top:${r.top + (r.height - 28) / 2}px;width:28px;height:28px;border-radius:6px;background:var(--md-outline-variant);color:var(--md-on-background);display:flex;align-items:center;justify-content:center`;
    x.innerHTML = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 2l8 8M10 2l-8 8"/></svg>'; pre.dataset.rr = "1"; x.dataset.rr = "1"; document.body.append(pre, x); });
  await shot(page, "e-003");
  await page.evaluate(() => { document.querySelectorAll("[data-rr]").forEach((n) => n.remove()); const i = document.getElementById("otp-phone") as HTMLInputElement; i.style.paddingLeft = ""; i.style.paddingRight = ""; });
  await page.getByRole("button", { name: "Send code" }).click(); await page.getByRole("heading", { name: "Enter the 6 digit code" }).waitFor(); await page.waitForTimeout(500); await shot(page, "t-004");
  const row = await page.evaluate(() => { const r = document.querySelector(".ui-code-row") as HTMLElement; const html = r.innerHTML; const kids = [...r.children] as HTMLElement[]; const last = kids[kids.length - 1];
    const b = document.createElement("button"); b.type = "button"; b.className = (kids[0] as HTMLElement).className; b.textContent = "Resend code"; last.replaceWith(b);
    const p = document.createElement("p"); p.style.cssText = "margin:-2px 0 0;text-align:right;font-size:14px;color:var(--gs-text-muted)"; p.innerHTML = 'No SMS? <button type="button" class="ui-link" style="font-weight:600">Get the code on a call</button>'; r.after(p); return html; });
  console.log("CODE ROW", row.slice(0, 400));
  await shot(page, "e-004");
});

test("007", async ({ page, context }) => {
  await setup(context, page, [], { pin: null }); await context.addInitScript(() => { if (typeof Notification === "undefined") (window as unknown as { Notification: unknown }).Notification = function () {}; Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true }); (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = () => Promise.resolve("denied"); });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Turn on alerts" }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600); await shot(page, "t-007");
});
test("007 proposed", async ({ page, context }) => {
  await setup(context, page, [order("placed")]); await page.goto("/customer/"); await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(900); await shot(page, "t-007-order");
  await page.evaluate(() => { const after = document.querySelector(".ui-after") as HTMLElement; const sr = (document.querySelector(".ui-slip") as HTMLElement).getBoundingClientRect(); const d = document.createElement("div");
    d.style.cssText = `box-sizing:border-box;width:${sr.width}px;margin:14px 0 14px ${sr.left}px;padding:14px 16px;border-radius:10px;background:var(--gs-lime-soft, var(--gs-lime));color:var(--md-on-tertiary);display:flex;flex-direction:column;gap:10px`;
    d.innerHTML = '<div style="display:flex;gap:12px;align-items:flex-start"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none;margin-top:2px"><path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9"/><path d="M10 20a2 2 0 0 0 4 0"/></svg><div><b style="display:block;font-size:16px;line-height:1.3">Know the moment it leaves the kitchen</b><span style="font-size:14px;line-height:1.4">One alert when the rider picks up. One at your door.</span></div></div><div style="display:flex;gap:16px;align-items:center"><button type="button" class="ui-btn" style="flex:1;min-height:48px">Turn on alerts</button><button type="button" class="ui-link" style="color:inherit;font-weight:600;padding:0 6px">Not now</button></div>';
    after.before(d); });
  await shot(page, "e-007");
  const info = await page.evaluate(() => { const slip = document.querySelector(".ui-slip, .ui-receipt, [class*='slip']") as HTMLElement | null; const main = document.querySelector("main") as HTMLElement; return { slip: slip?.className, kids: [...(slip?.parentElement?.children ?? [])].map((c) => `${c.tagName}.${(c as HTMLElement).className}`).slice(0, 10), main: main?.className }; });
  console.log("ORDER PAGE", JSON.stringify(info));
});

test("009", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null }); net.state.geocode = GEO; await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: TILE })); await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5377, longitude: 77.2532 });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).waitFor(); await page.waitForTimeout(1400);
  await page.getByRole("button", { name: "Use my current location" }).click(); await page.getByRole("button", { name: "Confirm & proceed" }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1500); await shot(page, "t-009");
  await page.evaluate(() => { const st = document.querySelector(".ui-pinmap-strip.ready") as HTMLElement; st.dataset.was = st.innerHTML; st.innerHTML = "<b>Hauz Khas Kitchen</b> cooks for this place · about 20 min"; });
  await shot(page, "e-008");
  await page.evaluate(() => { const st = document.querySelector(".ui-pinmap-strip.ready") as HTMLElement; st.innerHTML = st.dataset.was!;
    const map = document.querySelector(".ui-pinmap-map") as HTMLElement; const o = document.createElement("div"); o.id = "rr-reach"; o.style.cssText = "position:absolute;inset:0;z-index:450;pointer-events:none";
    o.innerHTML = `<svg width="412" height="915" viewBox="0 0 412 915" style="position:absolute;inset:0"><circle cx="286" cy="300" r="250" fill="rgba(62,92,70,0.07)" stroke="#3E5C46" stroke-width="2" stroke-dasharray="7 7"/></svg>
<div style="position:absolute;left:286px;top:286px;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:4px"><span style="width:34px;height:34px;border-radius:6px;background:#3E5C46;display:flex;align-items:center;justify-content:center"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13.9V20h12v-6.1M6 13.9A4 4 0 1 1 7.4 6.1a5 5 0 0 1 9.2 0A4 4 0 1 1 18 13.9M6 17h12"/></svg></span><span style="background:#fff;border-radius:6px;padding:3px 8px;font-size:12px;font-weight:700;color:#22332A;box-shadow:0 1px 3px rgba(0,0,0,.18);white-space:nowrap">Hauz Khas Kitchen</span></div>
<span style="position:absolute;left:84px;top:508px;font-family:var(--gs-font-mono);font-size:11px;letter-spacing:.04em;color:#3E5C46;background:rgba(255,255,255,.85);border-radius:4px;padding:2px 6px;white-space:nowrap">our kitchen brings food inside this line</span>`;
    map.append(o); });
  await shot(page, "e-009");
  await page.evaluate(() => { document.getElementById("rr-reach")!.remove(); const st = document.querySelector(".ui-pinmap-strip.ready") as HTMLElement; st.className = "ui-pinmap-strip warn"; st.textContent = "Zoom in to set the pin on your building";
    const hint = document.querySelector(".ui-pinmap-hint"); if (hint) hint.textContent = "Zoom in to set the pin";
    (document.querySelector(".ui-pinmap-card .ui-btn.big") as HTMLButtonElement).disabled = true; });
  await shot(page, "e-009-far");
});

test("011", async ({ page, context }) => {
  await setup(context, page, [], { pin: null }); await page.goto("/customer/"); await typePlace(page, "110099", "Sector 62, Noida, Uttar Pradesh 201301");
  await expect(page.getByRole("heading", { name: "We don't reach here yet" })).toBeVisible(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700); await shot(page, "t-011");
  await page.evaluate(() => { const place = document.querySelector(".ui-nkplace") as HTMLElement; const p = document.createElement("p"); p.style.cssText = "margin:12px 0 0;font-size:14px;line-height:1.45;color:var(--gs-text-muted)"; p.innerHTML = "We only deliver where the food arrives hot. Our nearest kitchen is about 35 min from here."; place.after(p); });
  await shot(page, "e-011");
});
