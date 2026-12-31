import { test } from "@playwright/test";
import fs from "node:fs";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import { signinSetup, toCode } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/w22";
const tree = (page: any, sel: string) => page.evaluate((sel: string) => { const out: string[] = []; const walk = (e: Element, d: number) => { if (d > 8) return; const r = e.getBoundingClientRect(); out.push(`${"  ".repeat(d)}${e.tagName.toLowerCase()}.${[...e.classList].join(".")} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} ${e.children.length ? "" : (e.textContent || "").slice(0, 60)}`); [...e.children].forEach((k) => walk(k, d + 1)); }; walk(document.querySelector(sel)!, 0); return out.join("\n"); }, sel);
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, serviceWorkers: "block", baseURL: "http://localhost:4180" });
test("code dom", async ({ page, context }) => { await signinSetup(context, page, { size: { width: 412, height: 915 } }); await toCode(page); await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}/p-code.png` }); fs.writeFileSync(`${OUT}/p-code.txt`, await tree(page, "main")); });
test("admin dom", async ({ page, context }) => {
  const net = await setup(context, page); net.state.admin = true; await page.goto("/admin/"); await page.getByRole("button", { name: "Settings", exact: true }).click(); await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/p-admin-list.png` }); fs.writeFileSync(`${OUT}/p-admin-list.txt`, await tree(page, "main"));
  await page.getByRole("button", { name: /Sign in|Login|login|Phone code/ }).first().click(); await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/p-admin-login.png` }); fs.writeFileSync(`${OUT}/p-admin-login.txt`, await tree(page, "main"));
});
test("bill dom", async ({ page, context }) => {
  await setup(context, page); await page.goto("/customer/"); await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.getByRole("button", { name: /View bill/ }).click(); await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/p-bill.png` });
});
