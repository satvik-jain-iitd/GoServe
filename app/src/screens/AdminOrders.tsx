// CR-0126, 0127, 0150, 0177: what needs him first, then what lives, then what is done today; and one order: the bill on paper, whom to call, what happened, and at the foot what this order needs now.
import { useCallback, useEffect, useState } from "react";
import { ADMIN_NO, answered, cancelIt, cancelNext, endedLines, first, isLive, longDay, moneyBack, moneyCame, moneyLine, needWords, readOne, refusedWord, rowEnd, showNumber, stateOf, story, time, alarmTitle, upiLink, upiOk, type AdminNo, type AdminOne, type AdminRow, type Day, type Need } from "../lib/adminDay";
import { no4 } from "../lib/kitchenDay";
import { photoUrl } from "../lib/kitchenPage";
import { formatRupees, linePaise } from "../lib/money";
import { reasonOf } from "../lib/orderEnd";
import { getClient } from "../lib/supabase";
import { Waiting } from "../ui";
import { AdjustLines } from "../ui/AdjustLines";
import { AskSheet, Field, Inner, Lead, Next, Reasons, TabFoot } from "../ui/Admin";
import { Rider } from "../ui/icons";
import type { Part } from "../ui/Pair";
import { Paper, Quiet, Row, Sign, StaffPage, StaffTop } from "../ui/Staff";
import type { Go } from "./AdminScreen";
import { readRisk, type WrongPin } from "../lib/adminCare";

export const RIDER = <Rider width={32} />;
export const CouldNotLoad = ({ title, onAgain }: { title: string; onAgain: () => void }) => <><StaffTop title={title} sub={longDay(new Date())} /><StaffPage><Quiet sign="retry" title="Could not load">Check your internet and try again.</Quiet></StaffPage><TabFoot parts={[{ icon: "retry", word: "Try again", kind: "main", onClick: onAgain }]} /></>;

export function AdminOrders({ day, pins = [], down, now, onAgain, go }: { day: Day | null; pins?: WrongPin[]; down: boolean; now: number; onAgain: () => void; go: (p: Go) => void }) {
  if (!day) return down ? <CouldNotLoad title="Orders" onAgain={onAgain} /> : <><StaffTop title="Orders" sub="Loading…" /><Waiting /></>;
  const live = day.orders.filter((o) => isLive(o.status)), done = day.orders.filter((o) => !isLive(o.status)), none = !live.length && !done.length;
  const row = (o: AdminRow) => {
    const [a, b, x] = rowEnd(o, now), [, sign] = stateOf(o.status);
    return <Row key={o.id} {...(sign === "rider" ? { mark: RIDER } : { sign })} danger={x && "sign"} title={o.name ?? `No. ${no4(o.id)}`} sub={`${o.kitchen} · ${formatRupees(o.total_paise)}`} end={<span className="as-end"><b className={x ? "x" : undefined}>{a}</b><small>{b}</small></span>} onClick={() => go({ k: "order", id: o.id })} />;
  };
  const open = (n: Need) => (n.kind === "stopped" ? go({ k: "set", view: "working" }) : n.kind === "photo" ? go({ k: "photo", id: n.kitchen_id }) : go({ k: "order", id: n.order }));
  const need = (n: Need, i: number) => { const w = needWords(n); return <Row key={i} tone="y" sign={w.sign} image={n.kind === "photo" ? photoUrl(n.object) : null} title={w.title} sub={w.sub} onClick={() => open(n)} />; };
  const needs = day.needs.length + pins.length > 0 && <section className="ks-card rows" aria-label="Needs you"><h2 className="ks-group">Needs you<span>{day.needs.length + pins.length}</span></h2>{day.needs.map((n, i) => (n.kind === "photo" ? null : need(n, i)))}{pins.map((p) => <Row key={p.order} tone="y" sign="pinq" title="The pin looks wrong" sub={`${first(p.name)} · ${p.stops} deliveries ended ${p.metres} m away`} onClick={() => go({ k: "pin", p })} />)}{day.needs.map((n, i) => (n.kind === "photo" ? need(n, i) : null))}</section>;
  return (
    <>
      <StaffTop title="Orders" sub={none ? "None yet today" : `${live.length} live, ${day.done} done today`} />
      <StaffPage>
        {needs || (!none && <Lead title="Nothing needs you">{live.length ? "Every live order is on time." : "No order is live."}</Lead>)}
        {none && !needs && <Quiet sign="bell" title="No orders yet">{day.kitchens_open === 0 ? "No kitchen is open now." : `${day.kitchens_open} ${day.kitchens_open === 1 ? "kitchen is" : "kitchens are"} open. New orders show here.`}</Quiet>}
        {live.length > 0 && <><h2 className="ks-group">Live</h2><div className="ks-list">{live.map(row)}</div></>}
        {done.length > 0 && <><h2 className="ks-group">Done today</h2><div className="ks-list">{done.map(row)}</div></>}
      </StaffPage>
      {down && <TabFoot text="No internet. This is what we last saw." parts={[{ icon: "retry", word: "Try again", onClick: onAgain }]} />}
    </>
  );
}

const Stars = ({ n }: { n: number }) => <span className="sr" role="img" aria-label={`${n} ${n === 1 ? "star" : "stars"}`}>{n}<svg className="ks-star" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path d="M12 3.500l2.700 5.500 6 .9-4.300 4.200 1 6L12 17.300 6.600 20.100l1-6L3.300 9.900l6-.9z" /></svg></span>;
type Sheet = "cancel" | "back" | "sent" | "paid" | "photo" | null;

export function OrderPage({ id, fresh, now, onBack, onChanged }: { id: string; fresh: Day | null; now: number; onBack: () => void; onChanged: () => Promise<void> }) {
  const [o, setO] = useState<AdminOne | null | undefined>(undefined), [down, setDown] = useState(false), [sheet, setSheet] = useState<Sheet>(null), [photo, setPhoto] = useState<string | null>(null);
  const load = useCallback(async () => { try { setO(await readOne(getClient(), id)); setDown(false); } catch { setDown(true); } }, [id]);
  useEffect(() => { void load(); }, [load, fresh]);
  const [risk, setRisk] = useState<string | null>(null);
  useEffect(() => { let on = true; void readRisk(getClient(), id).catch(() => null).then((x) => { if (on) setRisk(x); }); return () => { on = false; }; }, [id]);
  const shot = o?.said.food?.photos[0];
  useEffect(() => {   // the photo is private: an address that works for ten minutes
    let on = true;
    if (shot) void getClient().storage.from("order-photos").createSignedUrl(shot, 600).then(({ data }) => { if (on) setPhoto(data?.signedUrl ?? null); }, () => undefined);
    return () => { on = false; };
  }, [shot]);
  if (o === undefined) return down ? <Inner title="Order" sub={`No. ${no4(id)}`} onBack={onBack} foot={[{ icon: "retry", word: "Try again", kind: "main", onClick: () => void load() }]}><Quiet sign="retry" title="Could not load">Check your internet and try again.</Quiet></Inner> : <><StaffTop title="Order" sub={`No. ${no4(id)}`} onBack={onBack} /><Waiting /></>;
  if (o === null) return <Inner title="Order" sub={`No. ${no4(id)}`} onBack={onBack}><Quiet sign="slip" title="This order is gone">It was removed from the record.</Quiet></Inner>;

  const who = first(o.name), live = isLive(o.status), refused = o.status === "cancelled" && (!!o.refuse_code || o.cancel_reason === "refused_at_door"), ended = o.status === "cancelled" && !refused, late = o.alarm?.kind === "not_accepted", fresh0 = o.status === "placed";   // just placed: no rider is looked for and nothing has happened yet (ai-a-risk)
  const changed = async () => { await load(); await onChanged(); };
  const bill = moneyLine(o), stamp = refused ? "Not delivered" : stateOf(o.status)[0];
  const quote = (about: "food" | "rider", n: number | null) => {
    if (n === null) return null;
    const s = o.said[about], why = (s?.reasons ?? []).filter((r) => r !== "other").map((r) => reasonOf(r, n === 5)[1]), under = about === "food" ? ["Food", ...(s?.words ? why : []), ...(s?.dishes ?? [])] : [s?.words ? why.join(", ") : "", o.rider?.name ? `${first(o.rider.name)}, the rider` : "The rider"].filter(Boolean);
    return <div className={about === "food" && photo ? "as-quote pic" : "as-quote"}><Stars n={n} /><div><b>{s?.words ? `“${s.words}”` : why.join(", ") || "No words"}</b><small>{under.join(" · ")}</small></div>{about === "food" && photo && <button type="button" aria-label="Open the photo" onClick={() => setSheet("photo")}><img src={photo} alt="What came" /></button>}</div>;
  };
  const callRow = (title: string, kind: string, phone: string | null | undefined, mark: { sign?: "user" | "hat"; mark?: React.ReactNode }, quiet?: string) => <Row {...mark} title={title} sub={quiet ?? [kind, ended ? "" : showNumber(phone)].filter(Boolean).join(" · ")} right={phone ? <a className="do" href={`tel:${phone}`} aria-label={`Call ${title}`} onClick={kind === "Customer" ? said : undefined}>Call</a> : <span />} />;
  // He calls: that is the answer the card on Orders waits for.
  const said = () => { const k = o.asks.stars ? "stars" : o.asks.money ? "money" : null; if (k) void answered(getClient(), o.id, k).then(() => onChanged()); };
  const customer = callRow(o.name ?? "No name", "Customer", o.phone, { sign: "user" }), kitchen = callRow(o.kitchen.name, "Kitchen", o.kitchen.phone, { sign: "hat" });
  const rider = o.rider ? callRow(o.rider.name ?? "The rider", "Rider", o.rider.phone, { mark: RIDER }) : live && !late ? callRow("No rider yet", "Rider", null, { mark: RIDER }, "Picked when the food is ready") : null;
  const cancel: Part = { icon: "close", word: "Cancel order", kind: "warn", onClick: () => setSheet("cancel") }, call = (name: string, phone: string | null, mine = false): Part[] => (phone ? [{ icon: "call", word: `Call ${name}`, kind: "main", href: `tel:${phone}`, onClick: mine ? said : undefined }] : []);
  const paidBackable = o.status === "delivered" && !!o.paid_by && !o.back && o.total_paise > 0, low = Math.min(o.food ?? 5, o.rider_stars ?? 5) <= 2;
  const foot: Part[] = live ? [cancel, ...(late ? call("kitchen", o.kitchen.phone) : [])]
    : o.asks.money ? [{ icon: "check", word: "It was paid", onClick: () => setSheet("paid") }, ...call(who, o.phone, true)]
      : low ? [...(paidBackable ? [{ icon: "back", word: "Money back", onClick: () => setSheet("back") } as Part] : []), ...call(who, o.phone, true)] : refused ? call(who, o.phone) : [];
  const card = late ? <div className="ks-card y"><h2>{alarmTitle("not_accepted", o.alarm!.mins)}</h2><p>The kitchen has not answered {who} yet.</p></div>
    : o.alarm ? <div className="ks-card y"><h2>{alarmTitle(o.alarm.kind, o.alarm.mins)}</h2><p>{o.alarm.kind === "not_ready" ? "The kitchen is late with the food." : o.alarm.kind === "no_rider" ? "The food waits at the kitchen." : "Call the rider."}</p></div>
      : refused ? <div className="ks-card"><h2>{refusedWord(o)}</h2><p>{o.rider?.name ? first(o.rider.name) : "The rider"} takes the food back to the kitchen.</p></div>
        : o.asks.money ? <div className="ks-card"><h2>Money not collected</h2><p>{needWords({ kind: "money", reason: o.money_due_reason ?? "", note: o.money_due_note, paise: o.total_paise, order: o.id, name: o.name, kitchen: "" }).sub.split(" · ").slice(1, -1).join(" · ")}.</p></div>
          : o.food !== null || o.rider_stars !== null ? <div className="ks-card">{quote("food", o.food)}{quote("rider", o.rider_stars)}</div> : null;
  return (
    <>
      <Inner title={ended ? `No. ${no4(o.id)}` : o.name ?? "No name"} sub={ended ? `${o.name ?? "No name"} · ${o.kitchen.name}` : `No. ${no4(o.id)} · ${time(o.at)}`} onBack={onBack} foot={foot.length ? foot : undefined}>
        {card}
        <Paper label={`Order ${no4(o.id)}`}>
          <div className="ks-line"><span>{o.kitchen.name}</span></div>
          <div className="as-stamp"><span className={`ui-stamp small ${o.status}`}>{stamp}</span></div>
          {o.items.map((i, n) => <div key={n} className="as-line"><span>{`${i.qty} × ${i.name}`}</span><span>{i.price_paise !== undefined && formatRupees(linePaise({ price_paise: i.price_paise, extras_paise: i.extras_paise, qty: i.qty }))}</span></div>)}
          <div className="as-adjust">{o.bill?.fees && (o.bill.fees.delivery_paise ?? 0) === 0 && <div><span>Delivery</span><span>Free</span></div>}<AdjustLines bill={o.bill} /></div>
          {!ended && <div className="as-cut"><p>{o.address}</p>{o.landmark && <small>Near {o.landmark.replace(/^near\s+/i, "")}</small>}</div>}
          <div className="as-cut as-total"><span>{bill[0]}</span><b>{formatRupees(bill[1])}</b></div>
        </Paper>
        {ended && <Lead title={endedLines(o)[0]}>{endedLines(o)[1]}</Lead>}
        {risk && live && <div className="ks-list"><Row sign="brain" title="Worth a look" sub={risk} /></div>}
        <h2 className="ks-group">Call</h2>
        <div className="ks-list">{late ? <>{kitchen}{customer}</> : <>{customer}{kitchen}{!ended && !fresh0 && rider}</>}</div>
        {!refused && !ended && !late && !fresh0 && !(low && !live) && <><h2 className="ks-group">What happened</h2><ol className="as-story">{story(o, now).map((s) => <li key={s.word} className={s.look || undefined} aria-current={s.look === "now" ? "step" : undefined}><i aria-hidden="true">{!s.look && <Sign name="check" size={14} stroke={3} />}</i><span>{s.word}</span><span>{s.at}</span></li>)}</ol></>}
      </Inner>
      {sheet === "cancel" && <CancelIt o={o} onClose={() => setSheet(null)} onDone={async () => { setSheet(null); await changed(); }} />}
      {(sheet === "back" || sheet === "sent") && <BackSheet o={o} onClose={() => setSheet(null)} onDone={async () => { setSheet(null); await changed(); }} />}
      {sheet === "paid" && <PaidSheet o={o} onClose={() => setSheet(null)} onDone={async () => { setSheet(null); await changed(); }} />}
      {sheet === "photo" && photo && <AskSheet label="The photo" over={`No. ${no4(o.id)}`} right={o.name ?? ""} onClose={() => setSheet(null)} parts={[{ icon: "close", word: "Close", onClick: () => setSheet(null) }]}><img className="as-see" src={photo} alt="What came" /></AskSheet>}
    </>
  );
}

type Act = { o: AdminOne; onClose: () => void; onDone: () => Promise<void> };
function useAct(onDone: () => Promise<void>) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  return { busy, error, run: async (f: () => Promise<string | null>) => { setBusy(true); setError(null); const e = await f(); setBusy(false); if (e) setError(e); else await onDone(); } };
}
function CancelIt({ o, onClose, onDone }: Act) {
  const [why, setWhy] = useState<AdminNo | null>(null), [words, setWords] = useState(""), a = useAct(onDone), title = "Cancel this order. Why?", ready = why !== null && (why !== "other" || words.trim().length >= 3);
  return (
    <AskSheet over={`No. ${no4(o.id)}`} right={o.name ?? undefined} title={title} error={a.error} onClose={onClose}
      parts={[{ icon: "close", word: "Cancel order", kind: ready ? "danger" : "asleep", off: !ready, busy: a.busy, onClick: () => void a.run(() => cancelIt(getClient(), o.id, why!, words)) }, { icon: "prev", word: "Keep it", onClick: onClose }]}>
      <Reasons title={title} list={ADMIN_NO} now={why} onPick={setWhy} />
      {why === "other" && <textarea aria-label="Say why" placeholder={`${first(o.name)} will read this. Say why.`} rows={2} maxLength={200} value={words} onChange={(e) => setWords(e.target.value)} />}
      <Next>{cancelNext(o)}</Next>
    </AskSheet>
  );
}
/** Paid at the door: his own UPI app sends it, then he says so; the UPI ID is never kept. Paid online: one tap, the gateway sends it. */
function BackSheet({ o, onClose, onDone }: Act) {
  const [upi, setUpi] = useState(""), [asked, setAsked] = useState(false), a = useAct(onDone), sum = formatRupees(o.total_paise), who = first(o.name), online = o.paid_by === "online", ok = upiOk(upi), over = { over: `No. ${no4(o.id)}`, right: o.name ?? undefined, onClose, error: a.error };
  const give = () => void a.run(() => moneyBack(getClient(), o.id));
  if (online) return <AskSheet {...over} title={`Give ${sum} back to ${who}?`} parts={[{ icon: "close", word: "Not now", onClick: onClose }, { icon: "back", word: "Give it back", kind: "main", busy: a.busy, onClick: give }]}><Next>It goes back the way it was paid. The bank may take 5 to 7 days. {who} gets one message now.</Next></AskSheet>;
  if (asked) return <AskSheet {...over} title={`Did you send ${sum}?`} sub={`To ${upi.trim()}`} parts={[{ icon: "close", word: "Not yet", onClick: () => setAsked(false) }, { icon: "check", word: "Yes, sent", kind: "main", busy: a.busy, onClick: give }]}><Next>{who} gets one message, and the order says Paid back.</Next></AskSheet>;
  return (
    <AskSheet {...over} title={`Give ${sum} back to ${who}?`} parts={[{ icon: "close", word: "Not now", onClick: onClose }, ok ? { icon: "out", word: "Open UPI app", kind: "main", href: upiLink(upi, o.name ?? "Customer", o.total_paise, no4(o.id)), onClick: () => setAsked(true) } : { icon: "out", word: "Open UPI app", kind: "asleep", off: true }]}>
      <Field label="UPI ID" value={upi} onChange={setUpi} inputMode="email" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={110} /><p className="as-under">Ask it on the call.</p>
      <Next>Your UPI app opens with the amount filled in. Then come back here.</Next>
    </AskSheet>
  );
}
function PaidSheet({ o, onClose, onDone }: Act) {
  const a = useAct(onDone), how = (m: "cash" | "upi_door") => void a.run(() => moneyCame(getClient(), o.id, m));
  return <AskSheet over={`No. ${no4(o.id)}`} right={o.name ?? undefined} title={`How did the ${formatRupees(o.total_paise)} come?`} error={a.error} onClose={onClose} parts={[{ icon: "cash", word: "Cash", busy: a.busy, onClick: () => how("cash") }, { icon: "qr", word: "UPI", onClick: () => how("upi_door") }]}><Next>The order says Paid. Cash counts as handed to the kitchen.</Next></AskSheet>;
}
