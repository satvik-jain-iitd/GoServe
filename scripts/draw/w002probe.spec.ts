import { test } from "@playwright/test";
import fs from "node:fs";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/w002";
test("probe", async ({ browser }) => {
  const size = { width: 412, height: 915 };
  const c = await browser.newContext({ viewport: size, deviceScaleFactor: 1, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
  await c.addInitScript(() => { try { localStorage.setItem("gs_intro_seen", "1"); } catch { /* */ } });
  const page = await c.newPage(); await signinSetup(c, page, { size });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with Google" }).waitFor(); await page.locator(".ui-start").waitFor({ state: "detached", timeout: 10000 }); await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/now412.png` });
  const tree = await page.evaluate(() => { const out: string[] = []; const walk = (e: Element, d: number) => { if (d > 7) return; const r = e.getBoundingClientRect(); out.push(`${"  ".repeat(d)}${e.tagName.toLowerCase()}.${[...e.classList].join(".")} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} ${e.children.length ? "" : (e.textContent || "").slice(0, 40)}`); [...e.children].forEach((k) => walk(k, d + 1)); }; walk(document.querySelector("main")!, 0); return out.join("\n"); });
  fs.writeFileSync(`${OUT}/tree.txt`, tree);
});
