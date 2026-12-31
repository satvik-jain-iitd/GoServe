// 22 Dec: optional extras stay folded until tapped (owner: "jo cheezen optional hain ... expanded ni dikhane ... jese note for the kitchen").
// The bill on the live build (main b841882, :4180): today, then the note folded into one row, then opened by a tap. The fold is drawn for the picture.
import { test, type Page } from "@playwright/test";
import fs from "node:fs";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
const OUT = "/home/claude/work/review/o22";
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const bill = async (page: Page, context: any) => { await setup(context, page); await page.goto("/customer/"); await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.getByRole("button", { name: /View bill/ }).click(); await page.waitForTimeout(800); };
test("bill note", async ({ page, context }) => {
  await bill(page, context); await page.screenshot({ path: `${OUT}/note-now.png` });
  const m = await page.evaluate(() => { const f = document.getElementById("note")!.closest(".ui-field") as HTMLElement; const h = f.getBoundingClientRect().height; const cnt = f.nextElementSibling as HTMLElement | null; const hc = cnt && /\/\s*200/.test(cnt.textContent || "") ? cnt.getBoundingClientRect().height : 0;
    f.style.display = "none"; if (hc && cnt) cnt.style.display = "none"; if (!hc) { const c = [...f.parentElement!.children].find((e) => /^\s*0\s*\/\s*200/.test(e.textContent || "")) as HTMLElement | undefined; if (c) c.style.display = "none"; }
    const b = document.createElement("button"); b.type = "button"; b.id = "rv-fold"; b.className = "ui-link"; b.style.cssText = "display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 0; font-weight: 600; text-align: left";
    b.innerHTML = '<span aria-hidden="true" style="font-size: 20px; line-height: 1">+</span> Add a note for the kitchen'; f.before(b); return { fieldHeight: Math.round(h + hc), rowHeight: 48 }; });
  fs.writeFileSync(`${OUT}/facts.json`, JSON.stringify(m)); await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}/note-folded.png` });
  await page.evaluate(() => { document.getElementById("rv-fold")!.remove(); const f = document.getElementById("note")!.closest(".ui-field") as HTMLElement; f.style.display = ""; for (const e of f.parentElement!.children) (e as HTMLElement).style.display = (e as HTMLElement).style.display === "none" ? "" : (e as HTMLElement).style.display;
    (f.querySelector("label") as HTMLElement).textContent = "Note for the kitchen"; });
  await page.locator("#note").fill("Less spicy, no onion"); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/note-open.png` });
});
