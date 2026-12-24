import { reloadPage } from "../lib/back";
import { useEffect, useState } from "react";
import { ALREADY_IN_USE, cachedSignedInName, friendlyAuth, givenNameOf, googleInApp, linkGoogle, markTried, rememberReturn, signedInName, takeTried, type ReturnScreen } from "../lib/auth";
import { forgetNative } from "../lib/pushNative";
import { askShell, inAppAgent } from "../lib/shellBridge";
import { ensureSession, getClient, signOutHere } from "../lib/supabase";
import { Button } from "../ui";

// One line under the title: "Continue with Google", or "Signed in as <name>". No password, no email form.
// `returnTo` is the screen Google comes back to (story #801). Only You asks for "account"; everywhere else the menu is right.
// Design review, SCREEN-002 (owner, 10 Dec 2026). Card CR-0007: from the tap until Google's page comes, the button shows a bar filling along its
// bottom edge and a second tap starts nothing. Card CR-0008: on the welcome the line is shown by the welcome itself (onLine), above the Terms line,
// so no button moves. Elsewhere (You, Admin) the line stays under the button, as before.
export type SignInLine = { text: string; error: boolean } | null;
type Google = { mode?: "link" | "signin"; returnTo?: ReturnScreen; onGivenName?: (name: string) => void; orMobile?: boolean };

/** One Google sign-in: who is signed in, the line to show, whether Google's page is on its way, and the tap itself. The button's look is the screen's own. */
export function useGoogle({ mode = "link", returnTo = "menu", onGivenName, orMobile }: Google) {
  const [name, setName] = useState<string | null>(() => cachedSignedInName());   // story #1134: the banner is there on the first paint; the call below only confirms it
  const [back] = useState(() => friendlyAuth(window.location.search, window.location.hash));
  const [error, setError] = useState<string | null>(back?.message ?? null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {   // back from Google's page with the Back key: the page may come from the browser's cache, so everything wakes
    const wake = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); };
    window.addEventListener("pageshow", wake);
    return () => window.removeEventListener("pageshow", wake);
  }, []);
  useEffect(() => {
    if (error) history.replaceState(null, "", window.location.pathname);   // shown once
    if (!back) takeTried();   // a clean return: the next error may sign in again
    // Story #635: the Google account is already on another user: this phone becomes that user (once; a second return with the same error only shows the line).
    if (back?.signIn && !takeTried()) { markTried(); rememberReturn(returnTo); void linkGoogle(getClient(), window.location.href.split("?")[0], "signin").then((e) => e && setError(e)); }
    let alive = true;
    ensureSession()
      .then(() => getClient().auth.getUser())
      .then(({ data }) => { if (!alive) return; setName(signedInName(data.user)); const given = givenNameOf(data.user); if (given) onGivenName?.(given); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  async function go() {
    if (busy) return;   // CR-0007: one tap starts one sign-in
    if (typeof navigator !== "undefined" && navigator.onLine === false) { setError("No internet. Connect and tap again."); return; }   // story #1108: never leave for the browser's error page
    setError(null); setBusy(true);
    rememberReturn(returnTo); await ensureSession().catch(() => {});
    // Epic 1986, W6: in the Play app Google's page cannot open in the WebView; Android's own account sheet answers through the bridge (the person may sit on it a while).
    const inApp = inAppAgent(navigator.userAgent);
    const line = inApp ? await googleInApp(getClient(), mode, () => askShell("googleSignIn", 5 * 60_000), undefined, orMobile) : await linkGoogle(getClient(), window.location.href.split("?")[0], mode);
    setError(line);
    if (line || inApp) setBusy(false);   // a line, or the account sheet was closed: everything wakes. Otherwise the browser is leaving for Google: the line stays
  }
  // Nothing typed is wrong here, so the line is plain (CR-0149); `error` only says whether a screen reader is told at once.
  const line: SignInLine = error ? { text: error, error: error !== ALREADY_IN_USE } : null;
  return { name, busy, line, go };
}

export function SignIn({ big, filled, mark, help, onLine, ...g }: Google & { big?: boolean; filled?: boolean; mark?: boolean; help?: string; onLine?: (line: SignInLine) => void }) {
  const { name, busy, line, go } = useGoogle(g);
  useEffect(() => { onLine?.(line); }, [line?.text]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (name && g.returnTo === "account") return null;   // CR-0143: You has its own Sign out of this phone; a second one beside the saved places went
  if (name) return (
    <p className="notice"><span data-testid="signed-in">Signed in as {name}</span>{" "}
      <Button variant="ghost" onClick={async () => { await forgetNative(window); await signOutHere(); reloadPage(); }}>Sign out</Button>   {/* story 1991: this phone's alert row goes first, best effort */}
    </p>
  );
  return (
    <div className={big ? "ui-google-stack" : undefined}>
      <Button variant={filled ? "primary" : "ghost"} size={big ? "big" : undefined} data-testid="google-signin" aria-busy={busy || undefined} className={busy ? "is-busy" : undefined} onClick={() => void go()}>
        {mark && <span className="ui-g-chip" aria-hidden="true"><img src="/brand/google-g.svg" width={20} height={20} alt="" /></span>}   {/* story 1373, Google's rule: the standard colour G on white */}
        {mark ? <span>Continue with Google</span> : "Continue with Google"}
        {busy && <span className="ui-busy-bar" aria-hidden="true" />}
      </Button>
      <span className="sr-only" role="status">{busy ? "Opening Google" : ""}</span>
      {help && <p className="ui-google-help">{help}</p>}
      {line && !onLine && <p role="alert">{line.text}</p>}
    </div>
  );
}
