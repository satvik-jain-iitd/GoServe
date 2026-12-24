// Story M.1 (#320): an installed app that stays open must pick up a new build.
// An iPhone checks for a new service worker only when the page loads, and a worker that takes over does not reload the page by itself.
import { reloadPage } from "./back";
export function buildLabel(build: string | undefined): string {
  return `Build ${build && build !== "dev" ? build.slice(0, 7) : "dev"}`;
}

type Sw = Pick<ServiceWorkerContainer, "addEventListener" | "getRegistration" | "controller">;
type Doc = Pick<Document, "addEventListener" | "visibilityState">;

/** Nothing would be lost by loading the page again: no sheet is open and no field holds words. */
export const atRest = (doc: Pick<Document, "querySelector" | "querySelectorAll"> = document): boolean =>
  !doc.querySelector("[role=dialog], [data-keep]") && ![...doc.querySelectorAll<HTMLInputElement>("input, textarea")].some((i) => !["checkbox", "radio", "search", "file"].includes(i.type) && i.value !== "");
const QUIET = "gs-new-build";   // the page loaded itself again for a new build: the opening film is not played a second time
export const reloadedForBuild = (): boolean => { try { const yes = sessionStorage.getItem(QUIET) === "1"; sessionStorage.removeItem(QUIET); return yes; } catch { return false; } };
export const reloadForBuild = (): void => { try { sessionStorage.setItem(QUIET, "1"); } catch { /* the film plays once more */ } reloadPage(); };

const LOOK_MS = 60_000;
/** A new build takes over while nobody is in the middle of something: at once when the page is out of sight, else at the first quiet minute (a kitchen's page is never out of sight). */
export function watchForUpdates(sw: Sw | undefined, doc: Doc, reload: () => void, rest: () => boolean = atRest, every: (fn: () => void, ms: number) => unknown = setInterval): void {
  if (!sw) return;
  const hadController = !!sw.controller;   // the first install has none: it must not reload the page
  let waits = false, done = false, touched = 0;
  const go = (now: boolean) => { if (!waits || done || !rest() || (!now && Date.now() - touched < LOOK_MS)) return; done = true; reload(); };
  sw.addEventListener("controllerchange", () => { if (!hadController || done || waits) return; waits = true; if (doc.visibilityState === "hidden") go(true); });
  doc.addEventListener("pointerdown", () => { touched = Date.now(); });
  every(() => go(false), LOOK_MS);
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState !== "visible") return go(true);
    sw.getRegistration().then((r) => r?.update()).catch(() => undefined);   // offline or blocked: try again next time
  });
}
