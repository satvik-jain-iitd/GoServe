// Epic #1953: the customer's welcome with three ways to sign in (email, Google, mobile), the number and email steps, and the code step (option A).
// Built from the approved frames in canvas-work/signin-frames (a.html, num_after.html, em.html, c1.html). Stories #1954 to #1958.
// The welcome is the one caller (story 1417: checkout opens no sheet), so the old sheet and its "Or, Google" welcome are gone.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useBackCloses } from "../lib/back";
import { Lockup } from "../ui";
import { capture } from "../lib/analytics";
import { cleanCode, cleanEmail, cleanPhone, isEmail, isMobile, sendCode, sendEmailCode, showPhone, verifyCode, verifyEmailCode, type EmailMode, type OtpResult } from "../lib/otp";
import { getClient } from "../lib/supabase";
import { Thali } from "../ui/Thali";
import { SignIn } from "./SignIn";

const RESEND_S = 30;

// The welcome page shell (the lockup, the zigzag, a tagline over one paper slip), shared with the kitchen and rider sign-in (item 17, 1 Dec).
function WelcomeFrame({ kicker = "Hot meals from our kitchen for you in 20 mins", children, onBlank }: { kicker?: string; children: ReactNode; onBlank?: (e: React.PointerEvent) => void }) {
  return (
    <main className="ui-welcome" onPointerDown={onBlank}>
      <header>
        <h1><Lockup /></h1>
        <div className="ui-zigzag" aria-hidden="true" />
        <p className="ui-welcome-kicker">{kicker}</p>
      </header>
      <section className="ui-slip" aria-label="Welcome"><div className="ui-slip-body">
        {children}
      </div></section>
    </main>
  );
}

// The one-tap Google welcome: title, a line, a picture in the middle, the Terms line, the Google button. The customer gives the thali; the kitchen and rider give a line icon.
export function GoogleWelcome({ kicker, title, sub, art, error }: { kicker?: string; title: string; sub: string; art: ReactNode; error?: string | null }) {
  return (
    <WelcomeFrame kicker={kicker}>
      <h2 className="ui-welcome-title">{title}</h2>
      <p className="ui-welcome-sub">{sub}</p>
      <div className="ui-welcome-thali">{art}</div>   {/* stories 1374, board O0g-F: 123 px under the slip top */}
      {error && <p role="alert" className="ui-field-error">{error}</p>}
      <p className="ui-welcome-terms">By continuing you agree to our <a href="/terms/">Terms</a> and <a href="/privacy/">Privacy</a></p>
      <SignIn mode="signin" big filled mark />
    </WelcomeFrame>
  );
}

const Ico = ({ d }: { d: ReactNode }) => <span className="ui-way-ico" aria-hidden="true"><svg viewBox="0 0 24 24">{d}</svg></span>;
const MAIL = <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /></>;
const PHONE = <><rect x="7" y="2.5" width="10" height="19" rx="2.2" /><path d="M11 18.3h2" /></>;

export type Ways = { email: boolean; mobile: boolean };
type Step = "ways" | "mobile" | "email" | "code";
const blurField = () => { const a = document.activeElement; if (a instanceof HTMLElement && a.matches("input")) a.blur(); };

// Story #1958 (S5): a tap on any place that is not a field or a button closes the keyboard and presses nothing.
const closeKeyboardOnBlank = (e: React.PointerEvent) => { if (!(e.target as HTMLElement).closest("input, button, a, label")) blurField(); };

export function OtpSheet({ phone: start, ways, onVerified }: { phone: string; ways: Ways; onVerified: (phone: string | null) => void }) {
  const [step, setStep] = useState<Step>("ways");
  const [via, setVia] = useState<"mobile" | "email">("mobile");
  const [phone, setPhone] = useState(isMobile(start) ? start : "");
  const [email, setEmail] = useState("");
  const [emailMode, setEmailMode] = useState<EmailMode>("link");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [error, setError] = useState<(OtpResult & { ok: false }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [until, setUntil] = useState(0);   // the time the resend opens
  const [now, setNow] = useState(() => Date.now());
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const guest = useRef("");
  const inFlight = useRef(0);
  const [retry, setRetry] = useState(0);   // a wrong code: the first box takes the focus once the boxes are awake again
  useEffect(() => { if (retry) boxes.current[0]?.focus(); }, [retry]);   // edge 18: an answer for a send that was left behind is dropped
  // Story 1415 and edge 50: Back goes one step back (code, then number or email, then the welcome); the welcome has nowhere to go back to. One history step per depth.
  useBackCloses(step !== "ways", () => { setError(null); setStep("ways"); });
  useBackCloses(step === "code", () => back());

  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  // Edge 21: the 30 seconds count from this phone's own clock at the send, never a server time, so a wrong clock still counts 30.
  const wait = Math.max(0, Math.ceil((until - now) / 1000));
  const code = digits.join("");
  const email1 = cleanEmail(email);

  function back() {
    setError(null);
    if (step === "code") { inFlight.current++; setBusy(false); setStep(via); } else setStep("ways");
  }
  async function send() {
    if (busy) return;   // edge 13: a double tap sends one code
    const me = ++inFlight.current;
    setBusy(true);
    setError(null);
    blurField();
    guest.current = (await getClient().auth.getSession().catch(() => null))?.data.session?.access_token ?? "";   // the guest's orders move with this token
    const r = via === "email" ? await sendEmailCode(email1) : await sendCode(phone);
    if (me !== inFlight.current) return;
    setBusy(false);
    if (!r.ok) { setError(r); return; }
    if (via === "email") setEmailMode((r as { mode?: EmailMode }).mode ?? "link");
    setDigits(Array(6).fill(""));
    setStep("code");
    setNow(Date.now());
    setUntil(Date.now() + RESEND_S * 1000);
  }
  async function verify() {
    if (busy || code.length !== 6) return;   // edge 14: a double tap checks once
    const me = ++inFlight.current;
    setBusy(true);
    setError(null);
    const r = via === "email" ? await verifyEmailCode(email1, code, emailMode, guest.current) : await verifyCode(phone, code);
    if (me !== inFlight.current) return;   // edge 15: Back before the answer
    setBusy(false);
    if (r.ok) { capture("code_ok"); onVerified(via === "mobile" ? phone : null); return; }
    setError(r);
    if (r.error === "wrong_code") { setDigits(Array(6).fill("")); setRetry((n) => n + 1); }
    if (r.error === "code_expired") setUntil(0);   // a true line, and Resend is awake at once
  }
  function typeAt(i: number, value: string) {
    const only = cleanCode(value);
    if (!only) return setDigits((d) => d.map((x, j) => (j === i ? "" : x)));
    setError(null);
    let filled = false;
    setDigits((d) => {   // from the latest boxes, not the render's: quick typing sends several keys before a render
      const next = [...d];
      only.slice(0, 6 - i).split("").forEach((c, k) => { next[i + k] = c; });   // a paste or the phone's autofill fills the boxes after this one too
      filled = next.every(Boolean);
      return next;
    });
    if (filled || i + only.length >= 6) blurField();   // S5: after the sixth digit the keyboard closes by itself
    else boxes.current[Math.min(i + only.length, 5)]?.focus();
  }

  const shown = [ways.email && "email", "google", ways.mobile && "mobile"].filter(Boolean) as ("email" | "google" | "mobile")[];
  if (step === "ways" && shown.length === 1) return <GoogleWelcome title="Sign in to start" sub="Then: order alerts and your address." art={<Thali />} />;

  const frame = (inner: ReactNode) => <WelcomeFrame onBlank={closeKeyboardOnBlank}>{inner}</WelcomeFrame>;
  const others = <button type="button" className="ui-btn ghost big" onClick={back}>Other ways to sign in</button>;

  if (step === "ways") {
    const last = shown[shown.length - 1];
    const way = (k: "email" | "mobile", text: string, d: ReactNode) => (
      <button key={k} type="button" className={k === last ? "ui-btn big" : "ui-btn ghost big"} onClick={() => { setVia(k); setError(null); setStep(k); }}>
        <Ico d={d} /><span>{text}</span>
      </button>
    );
    return frame(
      <>
        <h2 className="ui-welcome-title">Sign in to start</h2>
        <p className="ui-welcome-sub">Then: order alerts and your address.</p>
        <div className="ui-welcome-thali"><Thali /></div>
        <p className="ui-welcome-terms">By continuing you agree to our <a href="/terms/">Terms</a> and <a href="/privacy/">Privacy</a></p>
        <div className="ui-ways">
          {shown.map((k) => k === "google" ? <SignIn key={k} mode="signin" big filled={last === "google"} mark /> : k === "email" ? way("email", "Continue with email", MAIL) : way("mobile", "Continue with mobile", PHONE))}
        </div>
      </>
    );
  }

  if (step === "mobile" || step === "email") {
    const ok = step === "mobile" ? isMobile(phone) : isEmail(email1);
    const submit = (e: FormEvent) => { e.preventDefault(); if (ok) void send(); };   // S5: the keyboard's Go or Enter key sends, as a tap on Send code
    return frame(
      <form className="ui-signin-step" onSubmit={submit} noValidate>
        <h2 className="ui-welcome-title">{step === "mobile" ? "Where do we reach you?" : "What is your email?"}</h2>
        <div className="ui-field">
          {step === "mobile" ? (
            <>
              <label htmlFor="otp-phone">Mobile</label>
              <div className="otp-phone otp-box">
                <input id="otp-phone" className="mono-input" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10 digit number" value={phone}
                  onChange={(e) => { const d = cleanPhone(e.target.value); setPhone(d); setError(null); if (d.length === 10) blurField(); }} />
              </div>
            </>
          ) : (
            <>
              <label htmlFor="otp-email">Email</label>
              <div className="otp-phone otp-box">
                <input id="otp-email" className="mono-input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" enterKeyHint="send" placeholder="name@example.com" value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(null); }} />
              </div>
            </>
          )}
        </div>
        <p role={error ? "alert" : "status"} className={error ? "ui-field-error ui-signin-line" : "ui-reason ui-signin-line"}>
          {error ? error.message : ok ? "" : step === "mobile" ? "Enter your 10 digit number." : "Enter your email."}
        </p>
        <div className="ui-ways ui-ways-end">
          {others}
          <button type="submit" className="ui-btn big" disabled={!ok || busy || error?.error === "too_many_sends"}>{busy ? "Sending…" : "Send code"}</button>
        </div>
      </form>
    );
  }

  return frame(
    <>
      <h2 className="ui-welcome-title">Enter the 6 digit code</h2>
      <p className="ui-welcome-sub">Sent to {via === "mobile" ? showPhone(phone) : email1}</p>
      <div className="otp-boxes">
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { boxes.current[i] = el; }} aria-label={`Digit ${i + 1}`} className="mono-input" type="text" inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"} value={d} disabled={busy}
            onChange={(e) => { const v = e.target.value; typeAt(i, d && v.length === 2 ? (v.startsWith(d) ? v.slice(1) : v.slice(0, 1)) : v); }}   /* edge 12: a digit typed in a full box replaces it */
            onKeyDown={(e) => { if (e.key === "Backspace" && !d && i > 0) boxes.current[i - 1]?.focus(); }} />
        ))}
      </div>
      <div className="ui-code-row">
        <button type="button" className="ui-link" onClick={back}>{via === "mobile" ? "Change number" : "Change email"}</button>
        {wait > 0 ? <span role="timer" className="ui-code-wait">Resend code in {wait} sec</span>
          : <button type="button" className="ui-link" disabled={busy || error?.error === "too_many_sends"} onClick={() => void send()}>Resend code</button>}
      </div>
      <p role={error ? "alert" : "status"} className="ui-field-error ui-signin-line">{error?.message ?? ""}</p>   {/* rule 23: the line keeps its room, nothing moves */}
      <div className="ui-ways ui-ways-end">
        <button type="button" className="ui-btn big" disabled={code.length !== 6 || busy} onClick={() => void verify()}>{busy ? "Checking…" : "Verify"}</button>
      </div>
    </>
  );
}
