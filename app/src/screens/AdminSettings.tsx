// CR-0136, 0137, 0146, 0153: the settings in three groups, each row with what is set now. A switch works at once; a number wakes one Save at the foot. Who changed it last stands in one plain line.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { checks, dayWord, readKeys, readWorking, verdict, type Keys } from "../lib/adminDay";
import { reloadPage } from "../lib/back";
import type { DoorMethod } from "../lib/doorMethods";
import { amountProblem, readEarlyFriend, saveEarlyFriend, type EarlyFriendSetting } from "../lib/earlyFriend";
import { feeProblem, readFeeSetting, saveFeeSetting, type FeeSetting } from "../lib/feeSetting";
import { readHandoverSwitches, saveHandoverSwitch, type HandoverSwitches, type HandoverWhich } from "../lib/handoverSwitch";
import { MAX_RUPEES as INC_MAX, MIN_RUPEES as INC_MIN, readIncentive, saveIncentive, type IncentiveSetting } from "../lib/incentive";
import { formatRupees } from "../lib/money";
import { readEmailSwitchAdmin, readOtpSwitchAdmin, saveEmailSwitch, saveOtpSwitch, type OtpSwitchAdmin } from "../lib/otpSwitch";
import { MAX_DAYS, MIN_DAYS, readPastDaysAdmin, savePastDays, type PastDaysSetting } from "../lib/pastDays";
import { qrAddress, readPayMethodsAdmin, readQrAdmin, setPayMethod, uploadQr, type PayMethodsAdmin, type QrAdmin } from "../lib/payMethods";
import { fetchWays } from "../lib/payWays";
import { getClient, signOutHere } from "../lib/supabase";
import { readSupportPhoneAdmin, saveSupportPhone, showPhone, supportPhoneProblem, type SupportPhoneSetting } from "../lib/supportPhone";
import { readSwapSetting, saveSwapSetting, swapPctProblem, type SwapSetting } from "../lib/swapSetting";
import { Amount, AskSheet, By, Counter, Field, Inner, Lead, SetRow, Switch } from "../ui/Admin";
import type { Part } from "../ui/Pair";
import { Row, StaffTop, type StaffSign } from "../ui/Staff";
import { PhotoList, readPhotos } from "./AdminPhotos";
import type { Go, Me } from "./AdminScreen";
import { AdminSim } from "./AdminSim";
import { RIDER } from "./AdminOrders";
import { WorkingPage } from "./AdminWorking";

export type SettingsView = "welcome" | "banner" | "fees" | "offers" | "pay" | "support" | "who" | "rider" | "codes" | "working" | "login" | "sim";
export const appKeys = async (): Promise<Keys | null> => readKeys(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, (await getClient().auth.getSession()).data.session?.access_token ?? "");
const list = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
let kept = 0, lines: Partial<Record<SettingsView, string>> = {}, look = 0;   // the last words and the place in the list: coming back shows them at once

export function AdminSettings({ go, me }: { go: (p: Go) => void; me: Me }) {
  const [st, setSt] = useState(lines), [needs, setNeeds] = useState(look), [leaving, setLeaving] = useState(false), box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (box.current) box.current.scrollTop = kept; }, []);
  useEffect(() => {
    const c = getClient(), put = (k: SettingsView, line: string) => setSt((o) => (lines = { ...o, [k]: line })), ignore = () => undefined, photos = (n: number) => `${n} ${n === 1 ? "photo" : "photos"}`;   // a read that fails says nothing
    readPhotos("welcome").then((l) => put("welcome", photos(l.length)), ignore);
    readPhotos("banner").then((l) => put("banner", `${photos(l.length)}, after the kitchen's own`), ignore);
    Promise.all([readFeeSetting(c), readSwapSetting(c)]).then(([f, s]) => put("fees", `${formatRupees(f.amount_paise)} · ${s.pct}% off a swap`), ignore);
    readEarlyFriend(c).then((e) => put("offers", e.on ? `Early friend offer, ${formatRupees(e.amount_paise)} off` : "Early friend offer is off"), ignore);
    Promise.all([readPayMethodsAdmin(c), fetchWays(c)]).then(([p, w]) => { const door = [p.methods.includes("cash") && "Cash", p.methods.includes("upi_door") && "UPI"].filter(Boolean) as string[], on = w?.online ?? []; put("pay", [door.length ? `${list(door)} at the door` : "", on.length ? `${list(on.map((x) => (x === "upi" ? "UPI" : "card")))} in the app` : ""].filter(Boolean).join(" · ") || "Nothing is on"); }, ignore);
    readSupportPhoneAdmin(c).then((s) => put("support", s.phone ? showPhone(s.phone) : "No number yet"), ignore);
    Promise.all([readPastDaysAdmin(c), readIncentive(c)]).then(([d, i]) => put("rider", `${d.days} past days · incentive ${i.on ? formatRupees(i.amount_paise) : "off"}`), ignore);
    readHandoverSwitches(c).then((h) => put("codes", `Kitchen ${h.kitchen.on ? "on" : "off"} · customer ${h.customer.on ? "on" : "off"}`), ignore);
    Promise.all([readOtpSwitchAdmin(c), readEmailSwitchAdmin(c)]).then(([o, e]) => put("login", o.on && e.on ? "Mobile and email code on" : o.on ? "Mobile code on" : e.on ? "Email code on" : "No way in is on"), ignore);
    readWorking(c).then((w) => { const v = verdict(checks(w, null, Date.now())); look = v.n; setNeeds(v.n); put("working", v.title); }, () => { look = 1; setNeeds(1); put("working", "Could not check"); });
  }, []);
  const row = (k: SettingsView, title: string, sign: StaffSign | null, sub = st[k]) => <Row key={k} {...(sign ? { sign } : { mark: RIDER })} tone={k === "working" && needs > 0 ? "y" : undefined} title={title} sub={sub} onClick={() => go({ k: "set", view: k })} />;
  return (
    <>
      <StaffTop title="Settings" sub="For every kitchen" />
      <div className="ui-scroll ks" ref={box} onScroll={(e) => { kept = e.currentTarget.scrollTop; }}><div className="ks-under" aria-hidden="true" />
        <section className="ks-card rows" aria-label="What customers see"><h2 className="ks-group">What customers see</h2>{row("welcome", "Welcome photos", "photo")}{row("banner", "Menu banner photos", "cam")}{row("fees", "Delivery fee and swaps", "bag")}{row("offers", "Offers", "gift")}{row("pay", "Payment methods", "bill")}{row("support", "Support", "call")}</section>
        <h2 className="ks-group">Kitchens and riders</h2>
        <div className="ks-list">{row("who", "Who decides", "brain", "The rule, everywhere")}{row("rider", "Rider app", null)}{row("codes", "Hand-over codes", "key")}</div>
        <h2 className="ks-group">This app</h2>
        <div className="ks-list">{row("working", "Is everything working?", "pulse")}{row("login", "Login", "lock")}{row("sim", "Simulator", "flask", "Made-up orders for tests")}
          <Row sign="chat" title="Send feedback" onClick={() => window.dispatchEvent(new Event("gs-feedback"))} />
          <Row sign="out" title="Sign out" sub={me.email ?? undefined} onClick={() => setLeaving(true)} /></div>
      </div>
      {leaving && <AskSheet title="Sign out?" sub="Alerts for you stop on this phone." onClose={() => setLeaving(false)} parts={[{ icon: "prev", word: "Stay", onClick: () => setLeaving(false) }, { icon: "out", word: "Sign out", kind: "main", onClick: () => void (async () => { try { await signOutHere(); } catch { /* offline */ } reloadPage(); })() }]} />}
    </>
  );
}

type P = { onBack: () => void };
export function SettingsPage({ view, me, onBack, onReset }: { view: SettingsView; me: Me; onBack: () => void; onReset: () => Promise<void> }): ReactNode {
  switch (view) {
    case "welcome": case "banner": return <PhotoList key={view} list={view} onBack={onBack} />;
    case "fees": return <Fees onBack={onBack} />; case "offers": return <Offers onBack={onBack} />; case "pay": return <Pay onBack={onBack} />; case "support": return <Support onBack={onBack} />;
    case "who": return <Who onBack={onBack} />; case "rider": return <RiderSet onBack={onBack} />; case "codes": return <Codes onBack={onBack} />; case "login": return <Login onBack={onBack} />;
    case "working": return <WorkingPage onBack={onBack} />; case "sim": return <AdminSim onBack={onBack} onReset={onReset} me={me} />;
  }
}
const COULD_NOT = "Could not load. Check your internet and try again.";
const by = (s: { updated_by: string | null; updated_at: string | null } | null | undefined) => `${s?.updated_by ?? "GoServe"}${s?.updated_at ? `, ${dayWord(s.updated_at)}` : ""}`;
const newer = <T extends { updated_by: string | null; updated_at: string | null }>(l: (T | null | undefined)[]): T | undefined => (l.filter(Boolean) as T[]).sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""))[0];
/** Reads once, and again after each change; the server's own answer is what stands on the page. */
function useSet<T>(read: () => Promise<T>) {
  const [now, setNow] = useState<T | null>(null), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false), get = useRef(read);
  const load = useCallback(async () => { try { const x = await get.current(); setNow(x); return x; } catch { setError(COULD_NOT); return null; } }, []);
  useEffect(() => { void load(); }, [load]);
  const run = async (f: () => Promise<string | null>) => { setBusy(true); setError(null); const e = await f(); if (e) setError(e); await load(); setBusy(false); return e; };
  return { now, error, setError, busy, run };
}
const two = (dirty: boolean, busy: boolean, onCancel: () => void, onSave: () => void): Part[] => [{ icon: "close", word: "Cancel", off: !dirty, onClick: onCancel }, { icon: "check", word: "Save", kind: dirty ? "main" : "asleep", off: !dirty, busy, onClick: onSave }];
const rupees = (p: number) => String(p / 100);

function Fees({ onBack }: P) {
  const s = useSet<[FeeSetting, SwapSetting]>(() => Promise.all([readFeeSetting(getClient()), readSwapSetting(getClient())])), [fee, setFee] = useState<string | null>(null), [pct, setPct] = useState<string | null>(null);
  const f0 = s.now ? rupees(s.now[0].amount_paise) : "", p0 = s.now ? String(s.now[1].pct) : "", f = fee ?? f0, p = pct ?? p0, dirty = !!s.now && (f !== f0 || p !== p0), last = newer(s.now ? [s.now[0], s.now[1]] : []);
  const save = () => { const wrong = feeProblem(f) ?? swapPctProblem(p); if (wrong) return s.setError(wrong); void s.run(async () => (f !== f0 ? await saveFeeSetting(getClient(), Number(f)) : null) ?? (p !== p0 ? await saveSwapSetting(getClient(), Number(p)) : null)).then((e) => { if (!e) { setFee(null); setPct(null); } }); };
  return (
    <Inner title="Delivery fee and swaps" sub="Settings" onBack={onBack} text={s.error} loud foot={two(dirty, s.busy, () => { setFee(null); setPct(null); s.setError(null); }, save)}>
      <div className="ks-card rows bare"><Amount title="Delivery fee" sub="On every order · ₹0 to ₹200" before="₹" max={3} off={!s.now} value={f} onChange={(v) => { setFee(v); s.setError(null); }} /><Amount title="Off a sold-out swap" sub="On the new dish · 0 to 50%" after="%" max={2} off={!s.now} value={p} onChange={(v) => { setPct(v); s.setError(null); }} /></div>
      {s.now && <By>{`₹${f0} and ${p0}% now, set by ${by(last)}`}</By>}
    </Inner>
  );
}
function Offers({ onBack }: P) {
  const s = useSet<EarlyFriendSetting>(() => readEarlyFriend(getClient())), [text, setText] = useState<string | null>(null), a0 = s.now ? rupees(s.now.amount_paise) : "", a = text ?? a0, dirty = !!s.now && a !== a0, on = s.now?.on === true;
  const save = () => { const wrong = amountProblem(a); if (wrong) return s.setError(wrong); void s.run(() => saveEarlyFriend(getClient(), on, Number(a))).then((e) => { if (!e) setText(null); }); };
  return (
    <Inner title="Offers" sub="Settings" onBack={onBack} text={s.error} loud foot={two(dirty, s.busy, () => { setText(null); s.setError(null); }, save)}>
      <div className="ks-card rows bare"><Switch title="Early friend offer" sub={on ? "On: money off the first order." : "Off: the normal price. Offers already given are dropped."} on={on} off={!s.now || s.busy} onChange={(v) => void s.run(() => saveEarlyFriend(getClient(), v, Number(a0)))} /><Amount title="Off the first order" sub="₹10 to ₹500" before="₹" max={3} off={!s.now} value={a} onChange={(v) => { setText(v); s.setError(null); }} /></div>
      {s.now && <By>{`${on ? "On" : "Off"} since ${s.now.updated_at ? dayWord(s.now.updated_at) : "the start"}, set by ${s.now.updated_by ?? "GoServe"}`}</By>}
    </Inner>
  );
}
function Pay({ onBack }: P) {
  const s = useSet<[PayMethodsAdmin, QrAdmin, ("upi" | "card")[]]>(async () => { const c = getClient(), [m, q, w] = await Promise.all([readPayMethodsAdmin(c), readQrAdmin(c), fetchWays(c)]); return [m, q, w?.online ?? []]; }), [keys, setKeys] = useState<Keys | null>(null), [qr, setQr] = useState(false);
  useEffect(() => { void appKeys().then(setKeys, () => undefined); }, []);
  const m = s.now?.[0] ?? null, q = s.now?.[1] ?? null, on: ("upi" | "card")[] = s.now?.[2] ?? [];
  const flip = (id: DoorMethod) => (v: boolean) => void s.run(async () => { const a = await setPayMethod(getClient(), id, v); return "line" in a ? a.line : null; });
  const online = (id: "upi" | "card") => (v: boolean) => void s.run(async () => { const { data, error } = await getClient().rpc("pay_way_set_v1", { p_way: id, p_on: v }); const a = data as { ok?: boolean; message?: string } | null; return !error && a?.ok ? null : a?.message ?? "Could not save. Try again."; });
  const pick = (f: File | undefined) => { if (f) { setQr(true); void s.run(() => uploadQr(getClient(), f)).then(() => setQr(false)); } };
  const ready = keys?.online === true || on.length > 0, APP: ["upi" | "card", string][] = [["upi", "UPI in the app"], ["card", "Card in the app"]];
  return (
    <Inner title="Payment methods" sub="Settings" onBack={onBack} text={s.error} loud>
      <div className="ks-card rows bare"><Switch title="Cash at the door" on={m?.methods.includes("cash") === true} off={!m || s.busy} onChange={flip("cash")} /><Switch title="UPI at the door" sub="The rider shows our QR." on={m?.methods.includes("upi_door") === true} off={!m || s.busy} onChange={flip("upi_door")} />{ready && APP.map(([k, w]) => <Switch key={k} title={w} sub={k === "card" ? "Also wallets and netbanking." : "PhonePe, Google Pay, Paytm and others."} on={on.includes(k)} off={s.busy} onChange={online(k)} />)}</div>
      {q && <div className="ks-list first"><Row sign="photo" tone={q.object ? undefined : "y"} image={q.object ? qrAddress(q.object) : null} title="Our UPI QR" sub={qr ? "Sending the picture…" : q.object ? `Set by ${by(q)}` : "None yet. Riders cannot take UPI."} right={<label className="do">{q.object ? "Change" : "Add"}<input type="file" className="as-hide" accept="image/png,image/jpeg,image/webp" aria-label={q.object ? "Change our UPI QR" : "Add our UPI QR"} disabled={s.busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>} /></div>}
      {!ready && <><h2 className="ks-group">Not set up yet</h2><div className="ks-list">{APP.map(([k, w]) => <SetRow key={k} title={w} sub="Needs the payment company's keys" dim><span /></SetRow>)}</div></>}
      {m && <By>{`Last changed by ${by(m)}`}</By>}
    </Inner>
  );
}
function Support({ onBack }: P) {
  const s = useSet<SupportPhoneSetting>(() => readSupportPhoneAdmin(getClient())), [text, setText] = useState<string | null>(null), t0 = s.now?.phone ? showPhone(s.now.phone) : "", t = text ?? t0, dirty = !!s.now && t.replace(/ /g, "") !== t0.replace(/ /g, "");
  const save = () => { const wrong = supportPhoneProblem(t); if (wrong) return s.setError(wrong); void s.run(() => saveSupportPhone(getClient(), t)).then((e) => { if (!e) setText(null); }); };
  return (
    <Inner title="Support" sub="Settings" onBack={onBack} text={s.error} loud foot={two(dirty, s.busy, () => { setText(null); s.setError(null); }, save)}>
      <div className="as-form top"><Field label="Support phone" type="tel" inputMode="numeric" autoComplete="off" placeholder="10 digits" value={t} onChange={(v) => { setText(v); s.setError(null); }} /></div>
      <By>Customers and riders call this number.{s.now?.phone ? ` Set by ${by(s.now)}.` : " No number is set yet."}</By>
    </Inner>
  );
}
function RiderSet({ onBack }: P) {
  const s = useSet<[PastDaysSetting, IncentiveSetting]>(() => Promise.all([readPastDaysAdmin(getClient()), readIncentive(getClient())])), [days, setDays] = useState<number | null>(null), [text, setText] = useState<string | null>(null);
  const d0 = s.now?.[0].days ?? 0, a0 = s.now ? rupees(s.now[1].amount_paise) : "", d = days ?? d0, a = text ?? a0, on = s.now?.[1].on === true, dirty = !!s.now && (d !== d0 || a !== a0), clear = () => { setDays(null); setText(null); s.setError(null); };
  const save = () => { const n = Number(a); if (!Number.isInteger(n) || n < INC_MIN || n > INC_MAX) return s.setError(`For each delivery: ₹${INC_MIN} to ₹${INC_MAX}.`); void s.run(async () => (d !== d0 ? await savePastDays(getClient(), d) : null) ?? (a !== a0 ? await saveIncentive(getClient(), on, n) : null)).then((e) => { if (!e) clear(); }); };
  return (
    <Inner title="Rider app" sub="Settings" onBack={onBack} text={s.error} loud foot={two(dirty, s.busy, clear, save)}>
      <div className="ks-card rows bare">
        <SetRow title="Past days" sub="0 is today only"><Counter label="Past days" words={s.now ? String(d) : "–"} less={!s.now || d <= MIN_DAYS} more={!s.now || d >= MAX_DAYS} onLess={() => setDays(d - 1)} onMore={() => setDays(d + 1)} /></SetRow>
        <Switch title="Incentive" sub="The rider sees it on Today" on={on} off={!s.now || s.busy} onChange={(v) => void s.run(() => saveIncentive(getClient(), v, Number(a0)))} />
        <Amount title="For each delivery" sub="Paid with the salary" before="₹" max={3} off={!s.now} value={a} onChange={(v) => { setText(v); s.setError(null); }} />
      </div>
      <h2 className="ks-group">Who gets the next order</h2>
      <By>The free rider with the fewest trips today, then the one with the shortest way. It picks by itself.</By>
    </Inner>
  );
}
function Codes({ onBack }: P) {
  const s = useSet<HandoverSwitches>(() => readHandoverSwitches(getClient())), flip = (w: HandoverWhich) => (v: boolean) => void s.run(() => saveHandoverSwitch(getClient(), w, v)), last = newer(s.now ? [s.now.kitchen, s.now.customer] : []);
  return (
    <Inner title="Hand-over codes" sub="Settings" onBack={onBack} text={s.error} loud>
      <div className="ks-card rows bare"><Switch title="At the kitchen" sub="The rider tells the cook a code. Off: only a tap." on={s.now?.kitchen.on === true} off={!s.now || s.busy} onChange={flip("kitchen")} /><Switch title="At the door" sub="The customer tells the rider a code. Off: only a tap." on={s.now?.customer.on === true} off={!s.now || s.busy} onChange={flip("customer")} /></div>
      {last?.updated_at && <By>{`Last changed by ${by(last)}`}</By>}
    </Inner>
  );
}
function Login({ onBack }: P) {
  const s = useSet<[OtpSwitchAdmin, OtpSwitchAdmin]>(() => Promise.all([readOtpSwitchAdmin(getClient()), readEmailSwitchAdmin(getClient())])), [o, e] = s.now ?? [null, null], last = newer([o, e]);
  return (
    <Inner title="Login" sub="Settings" onBack={onBack} text={s.error} loud>
      <div className="ks-card rows bare"><Switch title="Mobile code" sub="A 6 digit code by SMS" on={o?.on === true} off={!o || s.busy} dim={!!o && !o.on} onChange={(v) => void s.run(() => saveOtpSwitch(getClient(), v))} /><Switch title="Email code" sub={e?.on ? "A 6 digit code by email" : "Off: customers use the mobile only"} on={e?.on === true} off={!e || s.busy} dim={!!e && !e.on} onChange={(v) => void s.run(() => saveEmailSwitch(getClient(), v))} /></div>
      {last && <By>{`Last changed by ${by(last)}`}</By>}
    </Inner>
  );
}
const DECIDES: [StaffSign | "rider", string][] = [["rider", "Which rider gets an order"], ["clock", "The minutes we promise"], ["hot", "When the food is ready"], ["hat", "Which kitchen cooks"], ["bell", "How many orders will come"], ["bowl", "How much to cook"], ["retry", "When to offer a later time"], ["user", "How many riders"], ["none", "Which order looks risky"]];
const Who = ({ onBack }: P) => <Inner title="Who decides" sub="For every kitchen" onBack={onBack}><Lead title="Fixed rules decide everything">A model may watch beside a rule. It decides only after you say yes.</Lead><div className="ks-list far">{DECIDES.map(([i, t]) => <Row key={t} {...(i === "rider" ? { mark: RIDER } : { sign: i })} title={t} sub="The rule" />)}</div></Inner>;
