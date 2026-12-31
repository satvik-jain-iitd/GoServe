// SCREEN-009 proposals: expected pictures simulated on the BUILT app (:4180), for the picture only. Not part of the repo.
import { test } from "@playwright/test";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s009/exp"; fs.mkdirSync(OUT, { recursive: true });
const TILE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64");
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
test("label 4: the strip's room kept from the start", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.geocode = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sampletown", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: TILE }));
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5377, longitude: 77.2532 });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).waitFor(); await page.waitForTimeout(1400);
  await page.getByRole("button", { name: "Use my current location" }).click(); await page.getByText("We deliver here", { exact: true }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/c36-rest.png` });
  await page.evaluate(() => { const st = document.querySelector(".ui-pinmap-strip") as HTMLElement; st.style.background = "#E8E3DB"; st.style.color = "#46524A"; st.textContent = "Checking this place…"; const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === "Confirm & proceed")!; b.disabled = true; });
  await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/c36-exp.png` });
  fs.writeFileSync(`${OUT}/c36.json`, JSON.stringify(await page.evaluate(() => { const st = document.querySelector(".ui-pinmap-strip")!; const r = st.getBoundingClientRect(); return { strip: [r.y, r.height] }; }))); fs.writeFileSync(`${OUT}/c36b.json`, JSON.stringify(await page.evaluate(() => { const y = (t: string) => Math.round([...document.querySelectorAll("button, span")].find((x) => x.textContent?.trim() === t)!.getBoundingClientRect().y); return { here: y("Current Location"), name: y("Pin on the map") }; })));
});
test("label 14: on its side, the card goes to the right", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
  const page = await context.newPage(); const net = await setup(context, page, [], { pin: null });
  net.state.geocode = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sampletown", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: TILE }));
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5377, longitude: 77.2532 });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).waitFor(); await page.waitForTimeout(1400);
  await page.locator("section.ui-landing").evaluate((e) => e.scrollTo(0, e.scrollHeight)); await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Use my current location" }).click(); await page.getByText("We deliver here", { exact: true }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/c38-cur.png` });
  const info = await page.evaluate(() => { const r = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }; return { card: r(".ui-pinmap-card"), here: r(".ui-pinmap-here"), pin: r(".ui-pinmap-pin"), top: r(".ui-pinmap-top"), hint: r(".ui-pinmap-hint") }; });
  // Expected: the card stands on the right, below the top bar; the pin and Current Location centre in the map that is left free on the left.
  await page.addStyleTag({ content: `.ui-pinmap-card { left: auto !important; right: 16px !important; top: 72px !important; bottom: auto !important; width: 360px !important; }
    .ui-pinmap-top { right: 392px !important; }
    .gs-here-dot { margin-left: -209px !important; margin-top: 19px !important; }
    .ui-pinmap-pin, .ui-pinmap-hint { left: 226px !important; }
    .ui-pinmap[data-step="pin"] .ui-pinmap-pin, .ui-pinmap-hint { top: 232px !important; }
    .ui-pinmap-here { left: -242px !important; top: 250px !important; bottom: auto !important; transform: translateX(-50%) !important; }` });
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/c38-exp.png` });
  fs.writeFileSync(`${OUT}/c38.json`, JSON.stringify({ before: info, after: await page.evaluate(() => { const r = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }; return { card: r(".ui-pinmap-card"), here: r(".ui-pinmap-here"), pin: r(".ui-pinmap-pin"), top: r(".ui-pinmap-top"), hint: r(".ui-pinmap-hint") }; }) }));
  await context.close();
});
