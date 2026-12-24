// Epic #1953: the customer's way in: the welcome with the ways to sign in, the number, the email, the password and the code. The logic is the epic's (stories #1954 to
// #1958) and the review's (CR-0006 to CR-0023); the look is the locked design's (CR-0051, 0052, 0065, 0066, 0079, 0148, 0149; 24 Dec 2026): the title on the
// coloured top, a photo of the food, the field at the thumb and one bar. No logo here: it shows once, in the opening (CR-0080).
import { keepCodeStep, loadCodeStep } from "../lib/codeStep";
import { useEffect, useRef, useState } from "react";
import { useBackCloses } from "../lib/back";
import { capture } from "../lib/analytics";
import { waysShown, type Way, type Ways } from "../lib/otpGate";
import { cleanCode, cleanEmail, cleanPhone, emailSignIn, emailSignUp, emailState, isEmail, isMobile, sendCode, showPhone, verifyCode, type EmailState, type OtpResult } from "../lib/otp";
import { Ask, FoodPhoto, type Food } from "../ui/Ask";
import { Go, Pair, type Part } from "../ui/Pair";
import { Reel, type Slide } from "../ui/Reel";
import { SignIn, useGoogle, type SignInLine } from "./SignIn";

const RESEND_S = 30;

// Card CR-0006: Terms and Privacy keep their look and have a 48 px touch area (look.css).
const TERMS = <p className="ui-ask-small terms">By continuing you agree to GoServe's <a href="/terms/">Terms</a> and <a href="/privacy/">Privacy</a></p>;
const STAFF_TERMS = <p className="ui-ask-small terms">By continuing you agree to our <a href="/terms/">Terms</a> and <a href="/privacy/">Privacy</a></p>;
// Card CR-0149: one short line, always right above what helps. Walnut when what was typed is wrong, plain ink for the network and for news.
function Line({ text, wrong, news }: { text: string | null | undefined; wrong?: boolean; news?: boolean }) {
  return text ? <p role={news ? "status" : "alert"} className={`ui-ask-line${wrong ? " wrong" : ""}`}>{text}</p> : null;
}
// Card CR-0009: the wall after a lost sign-in says why, and that the bill is kept.
export const LOST_NOTE = "You were signed out. Your bill is kept.";

// The door of the kitchen, rider and admin apps (CR-0106, 0115, 0125): one title, one line, one photo, one button. The app cannot be used without the person's Google account.
export function GoogleWelcome({ title, sub, food, error }: { title: string; sub: string; food: Food; error?: string | null }) {
  const [line, setLine] = useState<SignInLine>(null);
  return (
    <Ask look="staff" label="Welcome" title={title} sub={sub} photo={<FoodPhoto food={food} />}>
      <Line text={line?.text ?? error} wrong={line?.error} />
      {STAFF_TERMS}
      <SignIn mode="signin" big filled mark onLine={setLine} />
    </Ask>
  );
}

type Step = "ways" | "mobile" | "email" | "password" | "code";
const MIN_PW = 8;
const GOOGLE_EMAIL = { ok: false as const, error: "google", message: "This email signs in with Google. Tap Other ways." };
// CR-0149: the words of a refusal on these screens. The server names the case; a case that is not here keeps the server's own line.
const WORDS: Record<string, string> = { wrong_code: "That code is not right. Type it again.", code_expired: "This code is too old. Get a new one.", wrong_password: "Wrong password. Forgot it? Tap Other ways." };
// With one way only there is no "Other ways" button, so no line may name it.
const wordsOf = (e: { error: string; message: string }, one: boolean) => { const w = WORDS[e.error] ?? e.message; return !one ? w : e.error === "google" ? "This email signs in with Google. Use another email." : e.error === "wrong_password" ? "Wrong password. Type it again." : w; };
const blurField = () => { const a = document.activeElement; if (a instanceof HTMLElement && a.matches("input")) a.blur(); };

// Story #1958 (S5): a tap on any place that is not a field or a button closes the keyboard and presses nothing.
const closeKeyboardOnBlank = (e: React.PointerEvent) => { if (!(e.target as HTMLElement).closest("input, button, a, label")) blurField(); };

export function OtpSheet({ phone: start, ways, onVerified, note, slides, still, from }: { phone: string; ways: Ways; onVerified: (phone: string | null) => void; note?: string | null; slides?: Slide[]; still?: boolean; from?: Food }) {   // still: the opening is on, the photos wait for its end. from: the photo the opening ended on
  const google = useGoogle({ mode: "signin", orMobile: ways.mobile });
  const [kept] = useState(loadCodeStep);   // the page was ended while he read the SMS: the six boxes again
  const [noSms, setNoSms] = useState(kept?.noSms ?? false);   // CR-0052: until the SMS company is set the server sends nothing, and the code step says so
  const [step, setStep] = useState<Step>(kept && ways.mobile ? "code" : "ways");
  const [phone, setPhone] = useState(kept?.phone ?? (isMobile(start) ? start : ""));
  const [email, setEmail] = useState("");
  const [has, setHas] = useState<EmailState>("new");   // what the server said the email has: new sets a password, password enters it
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const latest = useRef<string[]>(digits);   // the latest boxes, also between renders: quick typing sends several keys before a render (CR-0014 reads the full code here)
  const putDigits = (next: string[]) => { latest.current = next; setDigits(next); };
  const [error, setError] = useState<(OtpResult & { ok: false }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState<"send" | "sms" | "call" | null>(null);   // which button the wait belongs to
  const [checking, setChecking] = useState(false);   // CR-0016: busy because the code is checked (not because a new code is sent)
  const [shape, setShape] = useState(false);   // CR-0018: the email field was left (or Next pressed) with something typed that is not a complete email
  const [until, setUntil] = useState(kept?.until ?? 0);   // the time the resend opens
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
    keepCodeStep(null);
    setError(null);
    inFlight.current++; setBusy(false); setSending(null); setChecking(false);
    if (step === "code" || step === "password") { setPassword(""); setShown(false); setStep(step === "code" ? "mobile" : "email"); } else setStep("ways");
  }
  // CR-0023: Other ways to sign in, from any step, goes to the welcome; the email stays kept for Continue with email, the password is cleared
  function toWays() {
    keepCodeStep(null);
    setError(null);
    inFlight.current++; setBusy(false); setSending(null); setChecking(false); setPassword(""); setShown(false); setStep("ways");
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
    if (me !== inFlight.current) { if (r.ok) onVerified(null); return; }
    setBusy(false);
    if (r.ok) { capture("code_ok"); onVerified(null); return; }
    setError(r);
  }
  async function send(how: "send" | "sms" | "call" = "send") {   // CR-0066: Get a call is the same code, read out by a phone call
    if (busy) return;   // edge 13: a double tap sends one code
    const me = ++inFlight.current;
    setBusy(true);
    setError(null);
    blurField();
    setSending(how);
    const r = await sendCode(phone, how === "call");
    if (me !== inFlight.current) return;
    setBusy(false);
    setSending(null);
    if (!r.ok) { setError(r); return; }
    setNoSms(r.sent === false);
    putDigits(Array(6).fill(""));
    setStep("code");
    setNow(Date.now());
    setUntil(Date.now() + RESEND_S * 1000);
    keepCodeStep({ phone, until: Date.now() + RESEND_S * 1000, at: Date.now(), noSms: r.sent === false });
  }
  async function verify(c = code) {
    if (busy || c.length !== 6) return;   // edge 14: a double tap checks once; CR-0014: a tap on Verify while the sixth digit's check runs sends nothing
    const me = ++inFlight.current;
    setBusy(true);
    setChecking(true);
    setError(null);
    const r = await verifyCode(phone, c);
    if (me !== inFlight.current) { if (r.ok) { keepCodeStep(null); onVerified(phone); } return; }   // Back before the answer (edge 15): a no is dropped; a yes has signed him in, so the app goes on
    setBusy(false);
    setChecking(false);
    if (r.ok) { keepCodeStep(null); capture("code_ok"); onVerified(phone); return; }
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

  const listed = waysShown(ways);
  const one = listed.length === 1;
  const held = busy && step !== "code";   // CR-0011, CR-0019, CR-0022: the button keeps its words and shows the moving line; what was typed stays readable (CR-0095)
  const heard = !held ? "" : step === "mobile" ? "Sending code" : step === "email" ? "Checking email" : "Signing in";
  const photo = <FoodPhoto food="roti" />;
  const wrong = !!error && error.error !== "network" && !error.error.endsWith("_unavailable");

  if (step === "ways") {
    const line = google.line ?? (note ? { text: note, error: false } : null);
    const part = (k: Way): Part => k === "google"
      ? { id: "way-google", word: null, say: "Continue with Google", mark: <img src="/brand/google-g.svg" width={28} height={28} alt="" />, busy: google.busy, onClick: () => void google.go(), kind: undefined }
      : { id: `way-${k}`, word: null, say: k === "email" ? "Continue with email" : "Continue with mobile", icon: k === "email" ? "mail" : "phone", kind: k === "mobile" ? "main" : undefined, onClick: () => { setError(null); setStep(k); } };
    // CR-0052: one way is a full button with its words; two or three share one bar of icons, the mobile filled: on the right of two, in the middle of three.
    const order: Way[] = listed.length === 2 && listed.includes("google") ? ["google", listed.find((k) => k !== "google")!] : listed;
    return (
      <Ask look="welcome" label="Welcome" title="Sign in to start" sub="Hot meals from our kitchen for you in 20 mins" photo={<Reel slides={slides} run={!still} from={from} />} busy={google.busy}>
        {line && <p role={line.error ? "alert" : "status"} className="ui-ask-line news">{line.text}</p>}
        {TERMS}
        {!one ? <Pair label="Ways to sign in" className="ways" parts={order.map(part)} />
          : listed[0] === "google" ? <button type="button" className={`ui-btn ghost big ui-one-google${google.busy ? " is-busy" : ""}`} aria-busy={google.busy || undefined} data-testid="google-signin" onClick={() => void google.go()}><img src="/brand/google-g.svg" width={20} height={20} alt="" /><span>Continue with Google</span>{google.busy && <span className="ui-busy-bar" aria-hidden="true" />}</button>
          : <Go icon={listed[0] === "email" ? "mail" : "phone"} onClick={() => { setError(null); setStep(listed[0] as "email" | "mobile"); }}>{listed[0] === "email" ? "Continue with email" : "Continue with mobile"}</Go>}
        <span className="sr-only" role="status">{google.busy ? "Opening Google" : ""}</span>
      </Ask>
    );
  }

  // The bar of a typed step: Other ways on the left, only when there is another way; the way on is on the right and filled.
  const bar = (word: string, icon: "next" | "check", ok: boolean, forward = false) => one
    ? <Go submit busy={held} off={!ok}>{word}</Go>
    : <Pair parts={[{ icon: "more", word: "Other ways", say: "Other ways to sign in", kind: forward ? "main" : undefined, onClick: toWays }, { icon, word, submit: true, kind: "main", busy: held, off: !ok }]} />;
  const gap = <div className={one ? "ui-ask-gap" : "ui-ask-gap wide"} />;

  if (step === "mobile") {
    const ok = isMobile(phone);
    return (
      <Ask label="Welcome" title="Where do we reach you?" photo={photo} busy={held} onBlank={closeKeyboardOnBlank} onSubmit={() => { if (ok) void send(); }}>
        <div className="ui-field">
          <label htmlFor="otp-phone">Mobile</label>
          <div className="otp-phone otp-box ui-91">
            <span>+91</span>
            <input id="otp-phone" className="mono-input" type="tel" inputMode="numeric" autoComplete="tel-national" enterKeyHint="go" placeholder="10 digit number" value={phone} readOnly={held}
              onChange={(e) => { const d = cleanPhone(e.target.value); setPhone(d); setError(null); if (d.length === 10) blurField(); }} />
          </div>
        </div>
        {error ? <Line text={wordsOf(error, one)} wrong={wrong} /> : gap}
        <span className="sr-only" role="status">{heard}</span>
        {bar("Send code", "next", ok && error?.error !== "too_many_sends")}
      </Ask>
    );
  }

  if (step === "email") {
    const ok = isEmail(email1);
    const short = !ok && !!email1 && shape;
    return (
      <Ask label="Welcome" title="What is your email?" photo={photo} busy={held} onBlank={closeKeyboardOnBlank} onSubmit={() => { if (ok) void checkEmail(); else if (email1) setShape(true); }}>
        <div className="ui-field">
          <label htmlFor="otp-email">Email</label>
          <div className="otp-phone otp-box">
            <input id="otp-email" className="mono-input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" enterKeyHint="next" placeholder="name@example.com" value={email} readOnly={held}
              onChange={(e) => { setEmail(e.target.value); setError(null); }} onBlur={() => { if (email1 && !isEmail(email1)) setShape(true); }}
              onKeyDown={(e) => { if (e.key === "Enter" && email1 && !isEmail(email1)) setShape(true); }} />   {/* CR-0018: a sleeping button sends no form, so the key itself says what is missing */}
          </div>
        </div>
        {error ? <Line text={wordsOf(error, one)} wrong={wrong} /> : short ? <Line text="Enter your full email, like name@example.com." wrong /> : gap}
        <span className="sr-only" role="status">{heard}</span>
        {bar("Continue", "next", ok && error?.error !== "google", error?.error === "google")}
      </Ask>
    );
  }

  if (step === "password") {
    const ok = password.length >= (has === "new" ? MIN_PW : 1);
    return (
      <Ask label="Welcome" title={has === "new" ? "Set a password" : "Enter your password"} sub={<>For {email1}<button type="button" className="ui-link" aria-label="Change email" onClick={back}>Change</button></>} photo={photo} busy={held} onBlank={closeKeyboardOnBlank} onSubmit={() => { if (ok) void enter(); }}>
        <input type="email" name="username" autoComplete="username" value={email1} readOnly hidden />   {/* a password manager saves the pair */}
        <div className="ui-field">
          <span className="ui-label-row"><label htmlFor="otp-password">Password</label>{has === "new" && <span>8 characters or more</span>}</span>
          <div className="otp-phone otp-box ui-pw" data-wrong={error?.error === "wrong_password" ? "" : undefined}>
            <input id="otp-password" className="mono-input" type={shown ? "text" : "password"} autoComplete={has === "new" ? "new-password" : "current-password"} autoCapitalize="none"
              enterKeyHint="go" value={password} readOnly={held} aria-invalid={error?.error === "wrong_password" || undefined} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
            <button type="button" className="ui-link ui-pw-show" onClick={() => setShown((v) => !v)}>{shown ? "Hide" : "Show"}</button>
          </div>
        </div>
        {error ? <Line text={wordsOf(error, one)} wrong={wrong} /> : gap}
        <span className="sr-only" role="status">{heard}</span>
        {bar(has === "new" ? "Continue" : "Sign in", "check", ok)}
      </Ask>
    );
  }

  // The code (CR-0066, CR-0149): under the boxes one thing at a time, first the 30 seconds, then two ways that help. In the test phase nothing is sent, so nothing is offered.
  const change = <button type="button" className="ui-link" aria-label="Change number" onClick={back}>Change</button>;
  const bad = error?.error === "wrong_code" || error?.error === "code_expired" || error?.error === "no_code" || error?.error === "too_many_attempts";
  return (
    <Ask label="Welcome" title="Enter the 6 digit code" photo={photo} busy={checking} onBlank={closeKeyboardOnBlank}
      sub={noSms ? <>Test phase: no SMS is sent to {showPhone(phone)}.<br />Enter the test code.{change}</> : <>Sent to {showPhone(phone)}{change}</>}>
      <div className="otp-boxes">
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { boxes.current[i] = el; }} aria-label={`Digit ${i + 1}`} aria-invalid={bad || undefined} className="mono-input" type="text" inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"} value={d} readOnly={busy}
            onChange={(e) => { const v = e.target.value; typeAt(i, d && v.length === 2 ? (v.startsWith(d) ? v.slice(1) : v.slice(0, 1)) : v); }}   /* edge 12: a digit typed in a full box replaces it */
            onKeyDown={(e) => { if (e.key === "Backspace" && !d && i > 0) boxes.current[i - 1]?.focus(); }} />
        ))}
      </div>
      <Line text={error && wordsOf(error, one)} wrong={wrong} />
      {noSms ? !error && <div className="ui-ask-gap" /> : (
        <div className="ui-ask-zone">
          {wait > 0 ? <span role="timer" className="ui-code-wait">Resend code in <b>{wait} sec</b></span>
            : <Pair className="quiet" label="No code yet" parts={[{ icon: "sms", word: "Resend code", busy: sending === "sms", off: checking || error?.error === "too_many_sends", onClick: () => void send("sms") }, { icon: "call", word: "Get a call", busy: sending === "call", off: checking || error?.error === "too_many_sends", onClick: () => void send("call") }]} />}
        </div>
      )}
      <span className="sr-only" role="status">{checking ? "Checking code" : ""}</span>
      <Go busy={checking} off={code.length !== 6 || (busy && !checking)} onClick={() => void verify()}>Verify</Go>
    </Ask>
  );
}
