// Epic #1953: the customer's welcome with three ways to sign in (email, Google, mobile), the number and email steps, the code step (option A), and the
// password step of the email way (owner, 6 Dec 2026: option B, two steps). Built from the approved frames in canvas-work/signin-frames (a.html,
// num_after.html, pb1.html, pb2.html, c1.html). Stories #1954 to #1958.
// The welcome is the one caller (story 1417: checkout opens no sheet), so the old sheet and its "Or, Google" welcome are gone.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { introWanted, runIntro } from "../lib/intro";
import { useBackCloses } from "../lib/back";
import { Lockup } from "../ui";
import { capture } from "../lib/analytics";
import { cleanCode, cleanEmail, cleanPhone, emailSignIn, emailSignUp, emailState, isEmail, isMobile, sendCode, showPhone, verifyCode, type EmailState, type OtpResult } from "../lib/otp";
import { Thali } from "../ui/Thali";
import { SignIn, type SignInLine } from "./SignIn";

const RESEND_S = 30;

// The welcome page shell (the lockup, the zigzag, a tagline over one paper slip), shared with the kitchen and rider sign-in (item 17, 1 Dec).
function WelcomeFrame({ kicker = "Hot meals from our kitchen for you in 20 mins", children, onBlank, busy }: { kicker?: string; children: ReactNode; onBlank?: (e: React.PointerEvent) => void; busy?: boolean }) {
  // Design review, SCREEN-001, card CR-0003 (owner, 9 Dec 2026): on the first open of a phone the welcome with the thali plays its intro, once.
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const el = root.current; if (!el || !el.querySelector(".ui-thali") || !introWanted()) return; return runIntro(el); }, []);
  return (
    <main className="ui-welcome" ref={root} onPointerDown={onBlank} data-busy={busy ? "" : undefined}>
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

// Design review, SCREEN-002 (owner, 10 Dec 2026). Card CR-0006: Terms and Privacy keep their look and get a 48 px touch area (ui.css).
const TERMS = <p className="ui-welcome-terms">By continuing you agree to our <a href="/terms/">Terms</a> and <a href="/privacy/">Privacy</a></p>;
// Card CR-0008: one line of the welcome, centred above the Terms line, so no button moves. An error in the error style; news (card CR-0009) in the colour of body text.
function WelcomeLine({ line }: { line: SignInLine }) {
  if (!line) return null;
  return line.error ? <p role="alert" className="ui-field-error">{line.text}</p> : <p role="status" className="ui-welcome-note">{line.text}</p>;
}
// Card CR-0009: the wall after a lost sign-in says why, and that the bill is kept.
export const LOST_NOTE = "You were signed out. Sign in to place your order. Your bill is kept.";

// The one-tap Google welcome: title, a line, a picture in the middle, the Terms line, the Google button. The customer gives the thali; the kitchen and rider give a line icon.
export function GoogleWelcome({ kicker, title, sub, art, error, note }: { kicker?: string; title: string; sub: string; art: ReactNode; error?: string | null; note?: string | null }) {
  const [line, setLine] = useState<SignInLine>(null);
  const [busy, setBusy] = useState(false);
  return (
    <WelcomeFrame kicker={kicker} busy={busy}>
      <h2 className="ui-welcome-title">{title}</h2>
      <p className="ui-welcome-sub">{sub}</p>
      <div className="ui-welcome-thali">{art}</div>   {/* stories 1374, board O0g-F: 123 px under the slip top */}
      <WelcomeLine line={line ?? (error ? { text: error, error: true } : note ? { text: note, error: false } : null)} />
      {TERMS}
      <SignIn mode="signin" big filled mark onLine={setLine} onBusy={setBusy} />
    </WelcomeFrame>
  );
}

const Ico = ({ d }: { d: ReactNode }) => <span className="ui-way-ico" aria-hidden="true"><svg viewBox="0 0 24 24">{d}</svg></span>;
const MAIL = <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /></>;
const PHONE = <><rect x="7" y="2.5" width="10" height="19" rx="2.2" /><path d="M11 18.3h2" /></>;

export type Ways = { email: boolean; mobile: boolean };
type Step = "ways" | "mobile" | "email" | "password" | "code";
const MIN_PW = 8;
const GOOGLE_EMAIL = { ok: false as const, error: "google", message: "This email signs in with Google. Tap Other ways to sign in, then Google." };
const blurField = () => { const a = document.activeElement; if (a instanceof HTMLElement && a.matches("input")) a.blur(); };

// Story #1958 (S5): a tap on any place that is not a field or a button closes the keyboard and presses nothing.
const closeKeyboardOnBlank = (e: React.PointerEvent) => { if (!(e.target as HTMLElement).closest("input, button, a, label")) blurField(); };

export function OtpSheet({ phone: start, ways, onVerified, note }: { phone: string; ways: Ways; onVerified: (phone: string | null) => void; note?: string | null }) {
  const [gLine, setGLine] = useState<SignInLine>(null);
  const [gBusy, setGBusy] = useState(false);
  const [step, setStep] = useState<Step>("ways");
  const [phone, setPhone] = useState(isMobile(start) ? start : "");
  const [email, setEmail] = useState("");
  const [has, setHas] = useState<EmailState>("new");   // what the server said the email has: new sets a password, password enters it
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const latest = useRef<string[]>(digits);   // the latest boxes, also between renders: quick typing sends several keys before a render (CR-0014 reads the full code here)
  const putDigits = (next: string[]) => { latest.current = next; setDigits(next); };
  const [error, setError] = useState<(OtpResult & { ok: false }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);   // CR-0016: busy because the code is checked (not because a new code is sent)
  const [shape, setShape] = useState(false);   // CR-0018: the email field was left (or Next pressed) with something typed that is not a complete email
  const [until, setUntil] = useState(0);   // the time the resend opens
  const [now, setNow] = useState(() => Date.now());
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const inFlight = useRef(0);
  const [retry, setRetry] = useState(0);   // a wrong code: the first box takes the focus once the boxes are awake again
  useEffect(() => { if (retry) boxes.current[0]?.focus(); }, [retry]);   // edge 18: an answer for a send that was left behind is dropped
  // Design review, SCREEN-004, card CR-0013 (owner, 10 Dec 2026): when the code step opens, the cursor waits in box 1, the box that takes the SMS code
  useEffect(() => { if (step === "code") boxes.current[0]?.focus(); }, [step]);
  // CR-0017 and CR-0020 (design review, SCREEN-005 and 006, owner 10 Dec 2026): when the number, email or password step opens, the cursor waits in its field,
  // with the app's tapped edge; after an error it stays where it was (this runs on a step change only)
  useEffect(() => {
    const id = step === "mobile" ? "otp-phone" : step === "email" ? "otp-email" : step === "password" ? "otp-password" : null;
    if (id) document.getElementById(id)?.focus();
    if (step !== "email") setShape(false);
  }, [step]);
  // Story 1415 and edge 50: Back goes one step back (code, then number or email, then the welcome); the welcome has nowhere to go back to. One history step per depth.
  useBackCloses(step !== "ways", () => toWays());
  useBackCloses(step === "code" || step === "password", () => back());

  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  // Edge 21: the 30 seconds count from this phone's own clock at the send, never a server time, so a wrong clock still counts 30.
  const wait = Math.max(0, Math.ceil((until - now) / 1000));
  const code = digits.join("");
  const email1 = cleanEmail(email);

  // CR-0019 (review 10 Dec): leaving a step drops the answer it waits for, so a late answer never opens the next step
  function back() {
    setError(null);
    inFlight.current++; setBusy(false); setChecking(false);
    if (step === "code" || step === "password") { setPassword(""); setShown(false); setStep(step === "code" ? "mobile" : "email"); } else setStep("ways");
  }
  // CR-0023: Other ways to sign in, from any step, goes to the welcome; the email stays kept for Continue with email, the password is cleared
  function toWays() {
    setError(null);
    inFlight.current++; setBusy(false); setChecking(false); setPassword(""); setShown(false); setStep("ways");
  }
  async function checkEmail() {
    if (busy) return;
    const me = ++inFlight.current;
    setBusy(true);
    setError(null);
    blurField();
    const r = await emailState(email1);
    if (me !== inFlight.current) return;
    setBusy(false);
    if (!r.ok) return setError(r);
    if (r.state === "google") return setError(GOOGLE_EMAIL);
    setHas(r.state);
    setPassword("");
    setShown(false);
    setStep("password");
  }
  async function enter() {
    if (busy || password.length < (has === "new" ? MIN_PW : 1)) return;   // a double tap sends once
    const me = ++inFlight.current;
    setBusy(true);
    setError(null);
    blurField();
    const r = has === "new" ? await emailSignUp(email1, password) : await emailSignIn(email1, password);
    if (me !== inFlight.current) return;
    setBusy(false);
    if (r.ok) { capture("code_ok"); onVerified(null); return; }
    setError(r);
  }
  async function send() {
    if (busy) return;   // edge 13: a double tap sends one code
    const me = ++inFlight.current;
    setBusy(true);
    setError(null);
    blurField();
    const r = await sendCode(phone);
    if (me !== inFlight.current) return;
    setBusy(false);
    if (!r.ok) { setError(r); return; }
    putDigits(Array(6).fill(""));
    setStep("code");
    setNow(Date.now());
    setUntil(Date.now() + RESEND_S * 1000);
  }
  async function verify(c = code) {
    if (busy || c.length !== 6) return;   // edge 14: a double tap checks once; CR-0014: a tap on Verify while the sixth digit's check runs sends nothing
    const me = ++inFlight.current;
    setBusy(true);
    setChecking(true);
    setError(null);
    const r = await verifyCode(phone, c);
    if (me !== inFlight.current) return;   // edge 15: Back before the answer
    setBusy(false);
    setChecking(false);
    if (r.ok) { capture("code_ok"); onVerified(phone); return; }
    setError(r);
    if (r.error === "wrong_code") { putDigits(Array(6).fill("")); setRetry((n) => n + 1); }
    if (r.error === "code_expired") setUntil(0);   // a true line, and Resend is awake at once
  }
  function typeAt(i: number, value: string) {
    const only = cleanCode(value);
    const next = [...latest.current];   // from the latest boxes, not the render's: quick typing sends several keys before a render
    if (!only) { next[i] = ""; return putDigits(next); }
    setError(null);
    only.slice(0, 6 - i).split("").forEach((c, k) => { next[i + k] = c; });   // a paste or the phone's autofill fills the boxes after this one too
    putDigits(next);
    const filled = next.every(Boolean);
    if (filled || i + only.length >= 6) blurField();   // S5: after the sixth digit the keyboard closes by itself
    else boxes.current[Math.min(i + only.length, 5)]?.focus();
    if (filled) void verify(next.join(""));   // CR-0014 (review 10 Dec): the sixth digit, typed, pasted or filled from the SMS, checks the code at once, as a tap on Verify would
  }

  const listed = [ways.email && "email", "google", ways.mobile && "mobile"].filter(Boolean) as ("email" | "google" | "mobile")[];
  if (step === "ways" && listed.length === 1) return <GoogleWelcome title="Sign in to start" sub="Then: order alerts and your address." art={<Thali />} note={note} />;

  const frame = (inner: ReactNode) => <WelcomeFrame onBlank={closeKeyboardOnBlank}>{inner}</WelcomeFrame>;
  // CR-0011 (review 10 Dec): while the code is sent, Send code keeps its words and shows the bar of CR-0007; Other ways and the field rest at 50% and do not react
  const sending = busy && step === "mobile";
  // CR-0019 and CR-0022: the same busy look while the email or the password is checked; the button keeps its word, the field and the links rest
  const held = busy && (step === "mobile" || step === "email" || step === "password");
  const heard = !held ? "" : step === "mobile" ? "Sending code" : step === "email" ? "Checking email" : "Signing in";
  const others = <button type="button" className="ui-btn ghost big" aria-disabled={held || undefined} onClick={() => { if (!held) toWays(); }}>Other ways to sign in</button>;

  if (step === "ways") {
    const last = listed[listed.length - 1];
    const way = (k: "email" | "mobile", text: string, d: ReactNode) => (
      <button key={k} type="button" className={k === last ? "ui-btn big" : "ui-btn ghost big"} onClick={() => { setError(null); setStep(k); }}>
        <Ico d={d} /><span>{text}</span>
      </button>
    );
    return (
      <WelcomeFrame onBlank={closeKeyboardOnBlank} busy={gBusy}>
        <h2 className="ui-welcome-title">Sign in to start</h2>
        <p className="ui-welcome-sub">Then: order alerts and your address.</p>
        <div className="ui-welcome-thali"><Thali /></div>
        <WelcomeLine line={gLine ?? (note ? { text: note, error: false } : null)} />
        {TERMS}
        <div className="ui-ways">
          {listed.map((k) => k === "google" ? <SignIn key={k} mode="signin" big filled={last === "google"} mark orMobile={listed.includes("mobile")} onLine={setGLine} onBusy={setGBusy} /> : k === "email" ? way("email", "Continue with email", MAIL) : way("mobile", "Continue with mobile", PHONE))}
        </div>
      </WelcomeFrame>
    );
  }

  if (step === "mobile" || step === "email") {
    const ok = step === "mobile" ? isMobile(phone) : isEmail(email1);
    const submit = (e: FormEvent) => { e.preventDefault(); if (ok) void (step === "mobile" ? send() : checkEmail()); else if (step === "email" && email1) setShape(true); };   // S5: the keyboard's Go or Enter key sends, as a tap on the button; CR-0018: Next on a part email says what is missing
    return frame(
      <form className="ui-signin-step" onSubmit={submit} noValidate data-busy={held ? "" : undefined}>
        <h2 className="ui-welcome-title">{step === "mobile" ? "Where do we reach you?" : "What is your email?"}</h2>
        <div className="ui-field">
          {step === "mobile" ? (
            <>
              <label htmlFor="otp-phone">Mobile</label>
              <div className="otp-phone otp-box">
                <input id="otp-phone" className="mono-input" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10 digit number" value={phone} readOnly={sending}
                  onChange={(e) => { const d = cleanPhone(e.target.value); setPhone(d); setError(null); if (d.length === 10) blurField(); }} />
              </div>
            </>
          ) : (
            <>
              <label htmlFor="otp-email">Email</label>
              <div className="otp-phone otp-box">
                <input id="otp-email" className="mono-input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" enterKeyHint="next" placeholder="name@example.com" value={email} readOnly={held}
                  onChange={(e) => { setEmail(e.target.value); setError(null); }} onBlur={() => { if (email1 && !isEmail(email1)) setShape(true); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && email1 && !isEmail(email1)) setShape(true); }} />   {/* the keypad's Next: a disabled Continue sends no form, so the key itself says what is missing */}
              </div>
            </>
          )}
        </div>
        <p role={error ? "alert" : "status"} className={error ? "ui-field-error ui-signin-line" : "ui-reason ui-signin-line"}>
          {error ? error.message : ok ? "" : step === "mobile" ? "Enter your 10 digit number." : email1 && shape ? "Enter your full email, like name@example.com." : "Enter your email."}
        </p>
        <span className="sr-only" role="status">{heard}</span>
        <div className="ui-ways ui-ways-end">
          {others}
          {step === "mobile"
            ? <button type="submit" className={sending ? "ui-btn big is-busy" : "ui-btn big"} aria-busy={sending || undefined} disabled={!ok || error?.error === "too_many_sends"}>Send code{sending && <span className="ui-busy-bar" aria-hidden="true" />}</button>
            : <button type="submit" className={held ? "ui-btn big is-busy" : "ui-btn big"} aria-busy={held || undefined} disabled={!ok}>Continue{held && <span className="ui-busy-bar" aria-hidden="true" />}</button>}
        </div>
      </form>
    );
  }

  if (step === "password") {
    const ok = password.length >= (has === "new" ? MIN_PW : 1);
    const submit = (e: FormEvent) => { e.preventDefault(); if (ok) void enter(); };
    return frame(
      <form className="ui-signin-step" onSubmit={submit} noValidate data-busy={held ? "" : undefined}>
        <h2 className="ui-welcome-title">{has === "new" ? "Set a password" : "Enter your password"}</h2>
        <p className="ui-welcome-sub">For {email1}</p>
        <input type="email" name="username" autoComplete="username" value={email1} readOnly hidden />   {/* a password manager saves the pair */}
        <div className="ui-field">
          <label htmlFor="otp-password">Password</label>
          <div className="otp-phone otp-box ui-pw">
            <input id="otp-password" className="mono-input" type={shown ? "text" : "password"} autoComplete={has === "new" ? "new-password" : "current-password"} autoCapitalize="none"
              enterKeyHint="go" value={password} readOnly={held} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
            <button type="button" className="ui-link ui-pw-show" onClick={() => setShown((v) => !v)}>{shown ? "Hide" : "Show"}</button>
          </div>
        </div>
        <div className="ui-code-row">
          <button type="button" className="ui-link" onClick={back}>Change email</button>
          {has === "new" && <span className="ui-code-wait">8 characters or more</span>}
        </div>
        <p role={error ? "alert" : "status"} className="ui-field-error ui-signin-line">{error?.message ?? ""}</p>   {/* rule 23: the line keeps its room */}
        <span className="sr-only" role="status">{heard}</span>
        <div className="ui-ways ui-ways-end">
          {others}   {/* CR-0023 (review 10 Dec): the password step has the same way out as the email and number steps, always there (rule 2) */}
          <button type="submit" className={held ? "ui-btn big is-busy" : "ui-btn big"} aria-busy={held || undefined} disabled={!ok}>Continue{held && <span className="ui-busy-bar" aria-hidden="true" />}</button>
        </div>
      </form>
    );
  }

  // CR-0016 (review 10 Dec): while the code is checked, Verify keeps its word and its fill and shows the bar of CR-0007; the boxes and the row rest at 50% and do not react
  return frame(
    <>
      <h2 className="ui-welcome-title">Enter the 6 digit code</h2>
      <p className="ui-welcome-sub">Sent to {showPhone(phone)}</p>
      <div className="otp-boxes" data-busy={checking ? "" : undefined}>
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { boxes.current[i] = el; }} aria-label={`Digit ${i + 1}`} className="mono-input" type="text" inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"} value={d} disabled={busy}
            onChange={(e) => { const v = e.target.value; typeAt(i, d && v.length === 2 ? (v.startsWith(d) ? v.slice(1) : v.slice(0, 1)) : v); }}   /* edge 12: a digit typed in a full box replaces it */
            onKeyDown={(e) => { if (e.key === "Backspace" && !d && i > 0) boxes.current[i - 1]?.focus(); }} />
        ))}
      </div>
      <div className="ui-code-row" data-busy={checking ? "" : undefined}>
        <button type="button" className="ui-link" onClick={back}>Change number</button>
        {wait > 0 ? <span role="timer" className="ui-code-wait">Resend code in {wait} sec</span>
          : <button type="button" className="ui-link" disabled={busy || error?.error === "too_many_sends"} onClick={() => void send()}>Resend code</button>}
      </div>
      <p role={error ? "alert" : "status"} className="ui-field-error ui-signin-line">{error?.message ?? ""}</p>   {/* rule 23: the line keeps its room, nothing moves */}
      <span className="sr-only" role="status">{checking ? "Checking code" : ""}</span>
      <div className="ui-ways ui-ways-end">
        <button type="button" className={checking ? "ui-btn big is-busy" : "ui-btn big"} aria-busy={checking || undefined} disabled={code.length !== 6 || (busy && !checking)} onClick={() => void verify()}>Verify{checking && <span className="ui-busy-bar" aria-hidden="true" />}</button>
      </div>
    </>
  );
}
