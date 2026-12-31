// The proposed welcome (CR-0051 option A, CR-0052) drawn onto the live build's welcome, for board pictures only. One helper so every picture shows the same welcome.
import type { Page, BrowserContext } from "@playwright/test";
export const IMG = "/home/claude/work/review/w002/img/";
export const routeImgs = (c: BrowserContext) => c.route("**/rv/*.webp", (r) => r.fulfill({ path: IMG + r.request().url().split("/").pop(), contentType: "image/webp" }));
export const REEL_CSS = `
 .rv-stage { position: absolute; inset: 0; overflow: hidden; border-radius: 14px; background: #1b1a17 }
 .rv-stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transform-origin: 50% 60% }
 .rv-bars { position: absolute; left: 12px; right: 12px; top: 12px; display: flex; gap: 6px; z-index: 3 }
 .rv-bars i { flex: 1; height: 3px; border-radius: 2px; background: rgba(255,255,255,.35); overflow: hidden; position: relative }
 .rv-bars i b { position: absolute; inset: 0; background: #fff; transform-origin: left }
 .rv-cap { position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; padding: 48px 16px 14px; color: #fff; font-family: var(--gs-font-display); font-weight: 700; font-size: 20px; line-height: 1.2;
   background: linear-gradient(to top, rgba(20,16,10,.78), rgba(20,16,10,0)); text-wrap: balance }
 .rv-cap small { display: block; font-family: var(--gs-font); font-weight: 500; font-size: 13px; line-height: 1.3; opacity: .9; margin-top: 4px; letter-spacing: 0 }
 .rv-stage.short .rv-cap small { display: none } .rv-stage.short .rv-cap { padding: 26px 12px 8px; font-size: 15px }`;
// ways: "mobile" removes every way but Continue with mobile (the default of CR-0052); "keep" leaves what the build shows (the admin switched them on).
// t: seconds since the reel started (3.2 s a photo, 0.7 s cross-fade, push-in 1.00 to 1.08)
export async function newWelcome(page: Page, o: { ways?: "mobile" | "keep"; t?: number } = {}) {
  await page.evaluate(([css, ways, t]) => {
    if (!document.getElementById("rv-css")) { const s = document.createElement("style"); s.id = "rv-css"; s.textContent = css as string; document.head.appendChild(s); }
    const waysEl = document.querySelector(".ui-welcome .ui-ways") ?? document.querySelector(".ui-welcome");
    if (!waysEl) return;
    if (ways === "mobile") for (const b of [...waysEl.querySelectorAll("button")]) if (/email|Google/i.test(b.textContent || "")) (b.closest(".ui-google-stack") || b).remove();
    let host = document.querySelector(".ui-welcome-thali") as HTMLElement | null;
    if (!host) { host = document.createElement("div"); host.className = "ui-welcome-thali"; const before = document.querySelector(".ui-signin-line, .ui-welcome-note, .ui-welcome-terms")!; before.parentElement!.insertBefore(host, before); }
    host.style.cssText = "flex: 1; min-height: 0; position: relative; display: block; padding: 0; margin: 0";
    if (!host.querySelector(".rv-stage")) host.innerHTML = `<div class="rv-stage">${["reel-tadka-p-720", "reel-roti-p-720", "reel-dal-p-720", "reel-lid-p-720"].map((s) => `<img src="/rv/${s}.webp" alt="">`).join("")}<div class="rv-bars">${"<i><b></b></i>".repeat(4)}</div><div class="rv-cap"></div></div>`;
    const stage = host.querySelector(".rv-stage") as HTMLElement; stage.classList.toggle("short", host.clientHeight < 170);
    const S = 3.2, F = 0.7, imgs = [...stage.querySelectorAll("img")] as HTMLElement[], n = imgs.length, tt = t as number;
    const cap = [["Tadka, the moment you order", "Cooked fresh in a kitchen near you"], ["Rotis, puffed on the flame", "Made when you order, not before"], ["Dal, poured hot", "Packed while it is still steaming"], ["Packed, and on its way", "Hot at your door in about 20 minutes"]];
    const i = Math.floor(tt / S) % n, p = (tt % S) / S, into = (tt % S) - (S - F);
    imgs.forEach((im, k) => { const next = k === (i + 1) % n && into > 0; im.style.opacity = String(k === i ? 1 : next ? into / F : 0); im.style.zIndex = String(k === i ? 1 : 2); im.style.transform = `scale(${1 + 0.08 * (k === i ? p : 0)})`; });
    [...stage.querySelectorAll(".rv-bars b")].forEach((b, k) => ((b as HTMLElement).style.transform = `scaleX(${k < i ? 1 : k === i ? p : 0})`));
    (stage.querySelector(".rv-cap") as HTMLElement).innerHTML = `${cap[i][0]}<small>${cap[i][1]}</small>`;
  }, [REEL_CSS, o.ways ?? "mobile", o.t ?? 1.0] as const);
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".rv-stage img")].every((i) => i.complete && i.naturalWidth > 0));
}

// The same reel in any host element (SCREEN-011 proposals): the host takes the free room of its column; under 170 px one caption line; under 72 px no reel.
export async function reelIn(page: Page, afterSel: string, t = 1.0) {
  await page.evaluate(([css, afterSel, t]) => {
    if (!document.getElementById("rv-css")) { const s = document.createElement("style"); s.id = "rv-css"; s.textContent = css as string; document.head.appendChild(s); }
    let host = document.querySelector(".rv-host") as HTMLElement | null;
    if (!host) { host = document.createElement("div"); host.className = "rv-host"; host.style.cssText = "flex: 1; min-height: 0; position: relative"; document.querySelector(afterSel as string)!.after(host); }
    if (host.clientHeight < 72) { host.innerHTML = ""; return; }
    if (!host.querySelector(".rv-stage")) host.innerHTML = `<div class="rv-stage">${["reel-tadka-p-720", "reel-roti-p-720", "reel-dal-p-720", "reel-lid-p-720"].map((s) => `<img src="/rv/${s}.webp" alt="">`).join("")}<div class="rv-bars">${"<i><b></b></i>".repeat(4)}</div><div class="rv-cap"></div></div>`;
    const stage = host.querySelector(".rv-stage") as HTMLElement; stage.classList.toggle("short", host.clientHeight < 170);
    const S = 3.2, F = 0.7, imgs = [...stage.querySelectorAll("img")] as HTMLElement[], n = imgs.length, tt = t as number;
    const cap = [["Tadka, the moment you order", "Cooked fresh in a kitchen near you"], ["Rotis, puffed on the flame", "Made when you order, not before"], ["Dal, poured hot", "Packed while it is still steaming"], ["Packed, and on its way", "Hot at your door in about 20 minutes"]];
    const i = Math.floor(tt / S) % n, p = (tt % S) / S, into = (tt % S) - (S - F);
    imgs.forEach((im, k) => { const next = k === (i + 1) % n && into > 0; im.style.opacity = String(k === i ? 1 : next ? into / F : 0); im.style.zIndex = String(k === i ? 1 : 2); im.style.transform = `scale(${1 + 0.08 * (k === i ? p : 0)})`; });
    [...stage.querySelectorAll(".rv-bars b")].forEach((b, k) => ((b as HTMLElement).style.transform = `scaleX(${k < i ? 1 : k === i ? p : 0})`));
    (stage.querySelector(".rv-cap") as HTMLElement).innerHTML = `${cap[i][0]}<small>${cap[i][1]}</small>`;
  }, [REEL_CSS, afterSel, t] as const);
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".rv-stage img")].every((i) => i.complete && i.naturalWidth > 0));
}
