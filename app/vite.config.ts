import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, minifySync, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { manifest, roleManifest } from "./src/pwa-manifest.ts";
import { ROLE_APPS, roleTitle } from "./src/lib/roles.ts";
import { pushWorkerSource } from "./src/pwa-push.ts";
import { rootPage, smallPagesOf } from "./src/legal/pages.ts";
import { holes } from "./src/legal/facts.ts";

const INTERNAL_PAGES = process.env.VITE_STYLEGUIDE === "1";   // our own pages: only in the builds of the tests
const noNotes = (html: string): string => html.replace(/[ \t]*<!--[\s\S]*?-->\n?/g, "");   // our notes to ourselves stay in the repo, not in the page

// One manifest file and one static HTML page per role app (story #83, install fix 22 Oct 2026).
// Chrome reads the manifest from the first HTML it gets, before any script runs. So each role page (dist/<role>/index.html) already links its own
// manifest and title; a script that swaps the link later is too late, and Add to Home Screen installed the domain instead of /customer/.
const rolePages = (): Plugin => ({
  name: "role-pages",
  enforce: "post",   // after the PWA plugin has put the default manifest link into index.html
  generateBundle(_, bundle) {
    const index = bundle["index.html"];
    if (!index || index.type !== "asset") throw new Error("role-pages: index.html is not in the bundle");
    const html = noNotes(String(index.source));
    for (const role of ROLE_APPS) {
      this.emitFile({ type: "asset", fileName: `manifests/${role}.webmanifest`, source: JSON.stringify(roleManifest(role)) });
      const page = html.replace('href="/manifest.webmanifest"', `href="/manifests/${role}.webmanifest"`).replace("<title>GoServe</title>", `<title>${roleTitle(role)}</title>`)
        .replaceAll('href="/icons/icon-192.png"', `href="/icons/${role}-192.png"`);   // the tab icon and the iPhone home-screen icon
      if (page === html) throw new Error(`role-pages: could not change the manifest link for ${role}`);
      this.emitFile({ type: "asset", fileName: `${role}/index.html`, source: page });
    }
    // The demo console and the style guide: in test builds only (VITE_STYLEGUIDE=1; #944).
    for (const page of INTERNAL_PAGES ? ["console", "styleguide"] : []) this.emitFile({ type: "asset", fileName: `${page}/index.html`, source: html });   // the pages that are the app with no role, once served by the fallback of "/"
    // CR-0151 (24 Dec 2026): the bare address opens the customer app at once. The story page of #503 is gone.
    index.source = rootPage();
  },
});

// The small pages (CR-0152, CR-0155, CR-0156, CR-0189): Privacy, Terms, their full texts, Refunds, Delivery, Contact and Get GoServe. Plain HTML written here from src/legal, so they open
// without the app and their one script gets its mark in the page rules below. What only the owner knows and has not given yet is printed, so nobody goes live with a hole unseen.
const smallPages = (): Plugin => ({
  name: "small-pages",
  generateBundle() {
    const read = (f: string) => readFileSync(resolve(__dirname, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, " ").trim();
    for (const page of smallPagesOf(read("src/legal/small.css"), read("src/styles/fonts.css"))) this.emitFile({ type: "asset", fileName: page.path, source: page.html });
    if (holes().length) this.warn(`small pages: still to fill in src/legal/facts.ts before the first live day: ${holes().join("; ")}`);
  },
});

// The worker is registered by main.tsx, one for each app at its own address (lib/phone.ts), not by the plugin at "/".
// The push handlers (story A7) are written at build time with this project's address and public key, then loaded by the generated service worker.
const pushWorker = (): Plugin => ({
  name: "push-worker",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "push-sw.js", source: minifySync("push-sw.js", pushWorkerSource(process.env.VITE_SUPABASE_URL ?? "", process.env.VITE_SUPABASE_ANON_KEY ?? "", process.env.VITE_VAPID_PUBLIC_KEY ?? "")).code });   // minified: smaller, and without our notes
  },
});

// What a page of ours may load and whom it may speak to (system design review, 24 Dec 2026). It is enforced, not only reported: a foreign script does not run. The list is made by the
// build from what the build really has: the server of this build, its map, its two staff webhooks, and the mark of every script that stands inside one of our own pages.
const host = (address: string | undefined): string => { try { return new URL((address ?? "").replace(/\{[a-z]\}/g, "0")).origin; } catch { return ""; } };
const PAY = "https://checkout.razorpay.com";
export const pagePolicy = (env: Record<string, string | undefined>, marks: string[]): string => {
  const api = host(env.VITE_SUPABASE_URL), list = (...x: string[]) => [...new Set(["'self'", ...x.filter(Boolean)])].join(" ");
  return Object.entries({
    "default-src": "'self'", "script-src": list(...marks, PAY), "frame-src": `${PAY} https://api.razorpay.com`,   // CR-0076: the payment company's own page and the banks behind it stand in its frame
    "style-src": "'self' 'unsafe-inline'", "font-src": "'self' data:",
    "img-src": list("data:", "blob:", "https:", host(env.VITE_MAP_TILES).replace(/^https:.*/, "")),   // a picture runs nothing, and a dish's photo may stand anywhere. The city's map (this machine) has no https
    "connect-src": list(api, api.replace(/^http/, "ws"), host(env.VITE_MAP_TILES), "https://nominatim.openstreetmap.org", host(env.VITE_SIM_URL), host(env.VITE_ENGINE_URL), env.VITE_POSTHOG_KEY ? "https://eu.i.posthog.com" : "", "https://api.razorpay.com", "https://lumberjack.razorpay.com"),
    "worker-src": "'self' blob:", "manifest-src": "'self'", "object-src": "'none'", "base-uri": "'self'", "form-action": "'self' https://api.razorpay.com", "frame-ancestors": "'none'",
  }).map(([k, v]) => `${k} ${v}`).join("; ");
};
const PLAIN_HEADERS = ["X-Content-Type-Options: nosniff", "X-Frame-Options: DENY", "Referrer-Policy: strict-origin-when-cross-origin", "Strict-Transport-Security: max-age=31536000", "Permissions-Policy: geolocation=(self), camera=(self), microphone=(self), payment=(self), usb=(), serial=(), bluetooth=()"];
const headers = (): Plugin => ({
  name: "page-headers", enforce: "post",
  generateBundle: { order: "post", handler(_, bundle) {
    const marks = new Set<string>();
    for (const f of Object.values(bundle)) if (f.type === "asset" && f.fileName.endsWith(".html")) for (const m of String(f.source).matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) marks.add(`'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
    this.emitFile({ type: "asset", fileName: "_headers", source: `/*\n${[...PLAIN_HEADERS, `Content-Security-Policy: ${pagePolicy(process.env, [...marks])}`].map((h) => `  ${h}\n`).join("")}` });
  } },
  // The tests run on `vite preview`, which knows nothing of Cloudflare's file: it sends the same headers, so every browser test runs under the real rules.
  configurePreviewServer(server) {
    const file = resolve(server.config.root, server.config.build.outDir, "_headers");
    const all = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter((l) => l.startsWith("  ")).map((l) => { const at = l.indexOf(":"); return [l.slice(2, at), l.slice(at + 1).trim()] as const; }) : [];
    server.middlewares.use((_req, res, next) => { for (const [k, v] of all) if (k !== "Strict-Transport-Security") res.setHeader(k, v); next(); });
  },
});

export default defineConfig({
  define: { __INTERNAL_PAGES__: JSON.stringify(INTERNAL_PAGES) },
  build: { target: ["chrome87", "safari14.1"], cssTarget: ["chrome87", "safari14.1"], rollupOptions: { input: { main: resolve(__dirname, "index.html") } } },   // the name "main" stays: the app's code is main-<mark>.js, as tests and the speed checks know it
  plugins: [react(), rolePages(), smallPages(), pushWorker(), headers(), VitePWA({ registerType: "autoUpdate", injectRegister: false, manifest, includeAssets: ["icons/*", "fonts/*", "brand/*", "food/*"], workbox: {
    importScripts: ["push-sw.js"],
    // Story 1842: the Android app opens /customer/?fcm_token=... Ignore the query when matching the precache, so it finds customer/index.html (offline too).
    ignoreURLParametersMatching: [/.*/],
    // Second guard: a role address never falls back to the page of the bare address (index.html).
    navigateFallbackDenylist: [/^\/(customer|kitchen|rider|admin)(\/|$)/],
  } })],
});
