import { resolve } from "node:path";
import { defineConfig, minifySync, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { manifest, roleManifest } from "./src/pwa-manifest.ts";
import { ROLE_APPS, roleTitle } from "./src/lib/roles.ts";
import { pushWorkerSource } from "./src/pwa-push.ts";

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
    // Story #503: the bare address is the static story page (story.html), not the app. The demo console that lived there moves to /console/, in test builds only (VITE_STYLEGUIDE=1; #944). Health and the style guide too, since 24 Dec 2026.
    for (const page of INTERNAL_PAGES ? ["console", "health", "styleguide"] : []) this.emitFile({ type: "asset", fileName: `${page}/index.html`, source: html });   // the pages that are the app with no role, once served by the fallback of "/"
    const story = bundle["story.html"];
    if (!story || story.type !== "asset") throw new Error("role-pages: story.html is not in the bundle");
    index.source = noNotes(String(story.source))
      .replace(/<link rel="manifest"[^>]*>/, "");                  // the story is not an installable app
    delete bundle["story.html"];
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

export default defineConfig({
  define: { __INTERNAL_PAGES__: JSON.stringify(INTERNAL_PAGES) },
  build: { target: ["chrome87", "safari14.1"], cssTarget: ["chrome87", "safari14.1"], rollupOptions: { input: { main: resolve(__dirname, "index.html"), story: resolve(__dirname, "story.html") } } },
  plugins: [react(), rolePages(), pushWorker(), VitePWA({ registerType: "autoUpdate", injectRegister: false, manifest, includeAssets: ["icons/*", "fonts/*", "brand/*", "food/*"], workbox: {
    importScripts: ["push-sw.js"],
    // Story 1842: the Android app opens /customer/?fcm_token=... Ignore the query when matching the precache, so it finds customer/index.html (offline too).
    ignoreURLParametersMatching: [/.*/],
    // Second guard: a role address never falls back to the story page (index.html).
    navigateFallbackDenylist: [/^\/(customer|kitchen|rider|admin)(\/|$)/],
  } })],
});
