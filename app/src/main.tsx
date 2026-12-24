import "./lib/safeStorage";   // first: before anything reads a saved value
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/app.css";
import { App } from "./App";
import { styleguideOn } from "./ui/flag";
import { roleFromPath, roleTitle } from "./lib/roles";
import { applyTheme } from "./lib/theme";
import { dropOldJoin } from "./lib/session";
import { claimDevice, startOver } from "./lib/deviceOwner";
import { beforeSignOut, getClient } from "./lib/supabase";
import { lockZoom } from "./lib/zoomLock";
import { reloadForBuild, watchForUpdates } from "./lib/updates";
import { initAnalytics, reportUncaught } from "./lib/analytics";
import { watchScrollEdges } from "./lib/scrollEdges";
import { listenShell } from "./lib/shellBridge";
import { startWorker } from "./lib/phone";
import { leavePhone } from "./lib/useAlerts";

// Our own pages (24 Dec 2026): the health page and the style guide are for us and the tests. The flag is a constant of the build, so a release build drops these two lines
// and never holds their code. Anything that reaches a phone can be read there; what must stay ours stays on the server.
const HealthScreen = __INTERNAL_PAGES__ ? lazy(() => import("./screens/HealthScreen").then((m) => ({ default: m.HealthScreen }))) : null;
const Styleguide = __INTERNAL_PAGES__ ? lazy(() => import("./ui/Styleguide").then((m) => ({ default: m.Styleguide }))) : null;

// Glass layer: a phone with under 2 GB gets today's solid colours (ui.css, @layer gs-glass). Chrome only; other browsers keep glass.
listenShell();   // story 1986, W4: the Play app posts its bridge port when the page has loaded
if (((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) < 2) document.documentElement.classList.add("gs-noglass");
watchScrollEdges();   // story 1899: the frosted lips show only while content scrolls under them

// The address picks the app (story #83). Each role page is a static file with its own manifest link and title (see vite.config.ts), so the install
// uses the right start address. The title is set here too, for the dev server where those static pages do not exist.
let store: Storage | null = null;
try { store = window.localStorage; } catch { /* storage blocked: the clock decides */ }
watchForUpdates(navigator.serviceWorker, document, reloadForBuild);   // an open installed app gets the new build (#320)
lockZoom(document);   // story #932: no pinch zoom, the tabs stay put
applyTheme(store, document);   // Day or Night; index.html already did it for the first paint
dropOldJoin();   // story #938: a key an older version saved is removed before anything reads a session
claimDevice();   // story 1115 (and 1139, below, for a sign-in with no reload): a different account on this phone never opens with the previous one's address (before anything reads the area, the draft or the alerts choice)
if (typeof window !== "undefined" && roleFromPath(window.location.pathname) === "customer") {   // story #1139: a sign-in as another account in this same tab (the phone-code path) takes the phone too; the screens hold the old state, so the page starts again
  try { getClient().auth.onAuthStateChange((event) => { if (event === "SIGNED_IN" && claimDevice(window.localStorage, true)) startOver(); }); } catch { /* no client (a page without the backend): nothing to watch */ }
}
const path = window.location.pathname;
const Internal = path.replace(/\/$/, "") === "/health" ? HealthScreen : styleguideOn(path, import.meta.env.VITE_STYLEGUIDE) ? Styleguide : null;
const role = roleFromPath(path);
if (role) document.title = roleTitle(role);
if (role && role !== "ops") { void startWorker(role); beforeSignOut(() => leavePhone(role)); }   // each app has its own worker, so its alerts carry its own name
if (role === "customer") void initAnalytics(import.meta.env);   // story #207: only when VITE_POSTHOG_KEY is set (dev builds)

// Story #740: an error React cannot recover from also reaches PostHog error tracking (dev builds); the console line stays.
createRoot(document.getElementById("root")!, { onUncaughtError: reportUncaught }).render(
  <StrictMode>
    {Internal ? <Suspense fallback={null}><Internal /></Suspense> : <App lock={role ?? undefined} />}
  </StrictMode>,
);
