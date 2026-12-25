// A cheap phone on a slow line: how long until the customer sees something, and until the menu stands. A ceiling, so that a heavier page is noticed before a customer notices it (24 Dec 2026).
import { expect, test } from "@playwright/test";
import { clean, customer, edge, HOME, phone, staff, type Phone } from "./world";

const LINE = { offline: false, latency: 150, downloadThroughput: (1600 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 };   // slow 4G
/** Opens the address on a phone four times slower than this machine; answers when the first thing could be seen, when `ready` stood there, and what came over the line. */
async function open(p: Phone, path: string, ready: string | RegExp): Promise<{ seen: number; ready: number; kb: number; js: number }> {
  const c = await p.context.newCDPSession(p.page); await c.send("Network.enable"); await c.send("Network.emulateNetworkConditions", LINE); await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  let bytes = 0, js = 0; const kind = new Map<string, string>();
  c.on("Network.responseReceived", (e) => kind.set(e.requestId, e.type)); c.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; if (kind.get(e.requestId) === "Script") js += e.encodedDataLength; });
  const at = Date.now(); await p.page.goto(path, { waitUntil: "commit" });
  await p.page.locator("img.gs-first.on, .ui-open-logo, h1, h2, button, [role=status]").first().waitFor({ state: "attached", timeout: 60_000 }); const seen = Date.now() - at;
  await expect(p.page.getByText(ready).first()).toBeVisible({ timeout: 60_000 }); const done = Date.now() - at;
  await c.send("Emulation.setCPUThrottlingRate", { rate: 1 }); await c.send("Network.emulateNetworkConditions", { ...LINE, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await c.detach();
  return { seen, ready: done, kb: Math.round(bytes / 1024), js: Math.round(js / 1024) };
}

test("a cheap phone on a slow line: each app shows itself in time, and the second opening is quicker", async ({ browser }) => {
  clean(); await edge.set({ reset: true });
  const said: Record<string, object> = {};
  const fresh = await phone(browser, "customer", { at: HOME, open: false }); said["Customer, first opening ever"] = await open(fresh, "/customer/", /GoServe|Continue|delivered/i);
  const c = await customer(browser); await c.page.waitForTimeout(1500); said["Customer, opened again"] = await open(c, "/customer/", /Dal Makhani/);
  const k = await phone(browser, "kitchen", { who: await staff("Sunita", "kitchen"), open: false }); said["Kitchen, first opening"] = await open(k, "/kitchen/", /Hauz Khas Kitchen|No orders|New/);
  const r = await phone(browser, "rider", { who: await staff("Rahul", "rider"), open: false }); said["Rider, first opening"] = await open(r, "/rider/", /Go online|offline/i);
  const a = await phone(browser, "admin", { who: await staff("Satvik", "admin"), open: false }); said["Admin, first opening"] = await open(a, "/admin/", /No orders yet/);
  console.log(JSON.stringify(said, null, 1));
  expect((said["Customer, first opening ever"] as { seen: number }).seen, "never a white page while the code is on its way").toBeLessThan(2500);
  for (const [what, m] of Object.entries(said) as [string, { ready: number }][]) expect(m.ready, `${what}: ${JSON.stringify(m)}`).toBeLessThan(what.includes("again") ? 5_000 : 10_000);
});
