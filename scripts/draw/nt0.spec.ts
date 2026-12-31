import { test } from "@playwright/test";
import { pin, appIcon, badge, show, G, Y, INK, type App } from "./nk";
import { pin as oldPin } from "./nkold";
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180" });
const c = (bg: string, inner: string, d = 96) => `<span style="width:${d}px;height:${d}px;border-radius:50%;background:${bg};display:flex;align-items:center;justify-content:center">${inner}</span>`;
const names: [App, string][] = [["bag", "Customer"], ["hat", "Kitchen"], ["ride", "Rider"], ["ctl", "Admin"]];
const cell = (h: string, bg = "#fff") => `<div style="background:${bg};border-radius:16px;height:132px;display:flex;align-items:center;justify-content:center;gap:16px">${h}</div>`;
test("icons", async ({ page }) => {
  const rows = names.map(([k, w]) => `<b style="align-self:center;font:600 22px Inter">${w}</b>${cell(appIcon(k, 92))}${cell(c(G, (oldPin as any)(k, 62)))}${cell(c(G, pin(k, 60)) + c(G, pin(k, 15), 24))}${cell(c(Y, pin(k, 60, INK, Y)) + c(Y, pin(k, 15, INK, Y), 24), "#1F232D")}`).join("");
  const hd = ["", "The app icon on the phone", "Before: a pin inside", "Now, in Day: only the sign", "Now, at Night"].map((x) => `<span style="font:500 17px/22px Inter;color:#4B5A50;align-self:end;text-align:center">${x}</span>`).join("");
  await show(page, false, `<div class="ph" style="width:1180px;padding:28px 32px 32px;background:#EEF0EA;color:#263528"><div style="display:grid;grid-template-columns:120px 1fr 1fr 1.1fr 1.1fr;gap:14px 16px">${hd}${rows}</div><p style="font:400 16px/23px Inter;margin:20px 0 0;color:#4B5A50">The small circle beside each one is the real size on a phone (24 points).</p></div>`, "icons-before-now", 1180, 1);
});
