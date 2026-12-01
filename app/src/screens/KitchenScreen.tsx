// The kitchen app on the Ink v3 boards K3 to K6 (story H11, #194): New tickets, Cooking, the Kitchen tab, and one ticket (K4) over the tabs.
import { useCallback, useEffect, useRef, useState } from "react";
import { cancelLine, cashByRider, cookingTickets, deliveredToday, hhmm, justCancelled, minutesAway, newTickets, nextStep, outsideHours, readyTickets, shortId, staffLabel, type Order } from "../lib/kitchen";
import { listRiders, type RiderListRow } from "../lib/admin";
import { getClient } from "../lib/supabase";
import { formatRupees } from "../lib/money";
import { NoteBand, Sheet, Skeleton, Tabs } from "../ui";
import { useBackCloses } from "../lib/back";
import { DishList } from "./KitchenTools";
import { PickupCodeSheet } from "./PickupCodeSheet";
import { useCodeSwitch } from "../lib/handoverCode";
import { alertsState, kitchenPush, ringOnce, startRing, unlockSound } from "../lib/push";
import { readOff, writeOff } from "../lib/alerts";
import { OrderSheet } from "./OrderSheet";
import type { KitchenGateState } from "./KitchenGate";

type Tab = "new" | "cooking" | "kitchen";
type Props = {
  orders: Order[]; loading: boolean; error: string | null; busyId: string | null;
  onStep: (order: Order, to: string) => Promise<{ code: string; message: string } | null>;
  onDecline: (order: Order, reason: string) => Promise<string | null>;   // story #934: the kitchen says no, in words the customer reads
  onHandover: (riderId: string) => Promise<string | null>;   // story #229: the kitchen confirms a rider's cash
  onCodeHandedOver?: (order: Order) => void;   // story 1667: the right rider code moved the order On the way
  gate: KitchenGateState | null;   // null in the demo console: no open switch, no dishes
};
const STAMP: Record<string, string> = { placed: "placed", accepted: "accepted", preparing: "cooking", ready: "ready" };
const stamp = (status: string): [string, string] => [staffLabel(status), STAMP[status] ?? ""];
const stepClass = (to: string) => (to === "preparing" ? "ui-btn ghost big" : "ui-btn big");   // story 1454 (board KC1): Start is an outline, Ready stays filled; same size, same place

export function KitchenScreen({ orders, loading, error, busyId, onStep, onDecline, onHandover, onCodeHandedOver, gate }: Props) {
  const [tab, setTab] = useState<Tab>("new");
  const [openId, setOpenId] = useState<string | null>(null);
  const fresh = newTickets(orders);
  const cooking = cookingTickets(orders);
  const ready = readyTickets(orders);
  const seen = useRef(new Set<string>());   // #230: tickets the cook had on Cooking; one that turns cancelled stays a minute with a stamp
  cooking.forEach((o) => seen.current.add(o.id));
  const done = deliveredToday(orders, new Date(), gate ? { opens: gate.opensAt, closes: gate.closesAt } : null);   // story #229: the day ends at closing time
  const onSlips = done.reduce((n, o) => n + o.total_paise, 0);
  const cash = cashByRider(done, orders);
  const [riders, setRiders] = useState<RiderListRow[]>([]);
  const [handoverError, setHandoverError] = useState<string | null>(null);
  const [minute, setMinute] = useState(() => hhmm(new Date().toISOString()));
  useEffect(() => { const t = setInterval(() => setMinute(hhmm(new Date().toISOString())), 60_000); return () => clearInterval(t); }, []);   // the clock line moves on its own
  useEffect(() => {   // the riders' names and locations for the ready tickets (#231) and the hand-over rows; read again each minute so "N min" moves (A59)
    if ((tab !== "kitchen" && tab !== "cooking") || !gate) return;
    listRiders(getClient()).then(setRiders).catch(() => setRiders([]));
  }, [tab, gate, minute]);
  const codeOn = useCodeSwitch("pickup_code_on", tab === "cooking" && ready.some((o) => !!o.rider_id), minute);   // story 1667: Enter code shows only while the switch is on
  const [coding, setCoding] = useState<Order | null>(null);
  const closeCoding = useCallback(() => setCoding(null), []);
  useBackCloses(!!coding, closeCoding);
  const riderName = (id: string) => riders.find((r) => r.user_id === id)?.name || "Rider";
  const riderLine = (o: Order) => {   // #231: who is coming for a ready order, and how far, when the location is fresh
    if (!o.rider_id) return "Rider on the way";
    const r = riders.find((x) => x.user_id === o.rider_id);
    const min = r && gate && r.updated_at ? minutesAway({ lat: r.lat ?? null, lng: r.lng ?? null, updated_at: r.updated_at }, gate) : null;
    return `${riderName(o.rider_id)}${min ? ` · ${min} min` : ""}`;
  };
  const [asking, setAsking] = useState<{ rider_id: string; inHand: number; older: number } | null>(null);   // story 1712: our own sheet asks, not the browser box
  const closeAsk = useCallback(() => setAsking(null), []);
  useBackCloses(!!asking, closeAsk);
  useEffect(() => {
    if (!asking) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") closeAsk(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [asking, closeAsk]);
  const notNow = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) notNow.current?.focus(); }, [asking]);   // the safe answer has the focus
  const handover = async () => {
    if (!asking) return;
    const id = asking.rider_id;
    closeAsk();
    setHandoverError(await onHandover(id));
  };
  // Owner, 1 Dec: a phone notification (queued by the database) and, while this app is open, a loud ring that repeats until no order waits for Accept. Staff only (the demo console has no gate).
  const push = (ask: boolean) => kitchenPush({
    vapidKey: import.meta.env.VITE_VAPID_PUBLIC_KEY ?? "",
    supported: () => "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined",
    subscribe: async (key) => (await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource })),
    save: async (payload) => (await getClient().rpc("save_push", payload)).error?.message ?? null,
  }, ask, () => Notification.requestPermission(), () => Notification.permission);
  const supportedHere = typeof Notification !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
  const [alerts, setAlerts] = useState(() => alertsState(typeof Notification === "undefined" ? undefined : Notification.permission, supportedHere, readOff(window.localStorage)));
  const staff = !!gate;
  const pushRef = useRef(push);
  pushRef.current = push;   // the effect below calls the latest push without listing it
  const saved = useRef(false);   // one save per open of the app: the tap below saves too, so the effect does not save a second time
  useEffect(() => { if (staff && alerts === "on" && !saved.current) { saved.current = true; void pushRef.current(false); } }, [staff, alerts]);   // an allowed phone saves its subscription again for this staff member, with no question
  const turnOnAlerts = async () => {
    unlockSound();
    writeOff(window.localStorage, false);
    const r = await push(true);
    if (r === "on") saved.current = true;
    setAlerts(r === "on" ? "on" : r === "denied" ? "blocked" : "ask");
  };
  useEffect(() => { if (!staff) return; const k = () => unlockSound(); window.addEventListener("pointerdown", k, { once: true }); return () => window.removeEventListener("pointerdown", k); }, [staff]);   // any tap lets the ring sound
  const waiting = fresh.length > 0;
  useEffect(() => (staff && waiting ? startRing(ringOnce) : undefined), [staff, waiting]);   // rings until Accept or Decline leaves none waiting
  const opened = openId ? orders.find((o) => o.id === openId) ?? null : null;
  const step = async (o: Order) => {
    const next = nextStep(o.status);
    if (!next) return;
    const failed = await onStep(o, next.to);
    if (!failed && opened) { setOpenId(null); setTab(next.to === "accepted" ? "cooking" : tab); }
  };
  const lines = (o: Order) => (   // story 1455 (boards KO1, KK1): the dishes and counts only; the cook needs no prices
    <div className="ui-slip-lines ui-ticket-big">{o.items.map((i) => <div key={i.menu_item_id}><span>{i.qty} × {i.name}</span></div>)}</div>
  );
  const row = (o: Order) => {
    const [word, cls] = stamp(o.status);
    const next = nextStep(o.status);
    return (
      <div key={o.id} className={o.status === "placed" ? "ui-ticket ui-ticket-solo" : "ui-ticket"}>
        <button type="button" className="ui-ticket-open" aria-label={`Open ticket ${shortId(o.id)}`} onClick={() => setOpenId(o.id)}>
          <span className="ui-ticket-head"><span className="mono">No. {shortId(o.id)} · {hhmm(o.created_at)}</span><span className={`ui-tag ${cls === "cooking" ? "" : cls}`}>{word}</span></span>
          {lines(o)}
          {o.instructions?.trim() && <NoteBand text={o.instructions.trim()} />}
        </button>
        {next && o.status !== "placed" ? <button type="button" className={stepClass(next.to)} aria-label={`${next.label} ${shortId(o.id)}`} disabled={busyId === o.id} onClick={() => void step(o)}>{next.label}</button>
          : o.status === "ready" && o.rider_id && codeOn ? <button type="button" className="ui-btn big ui-enter-code" aria-label={`Enter code ${shortId(o.id)}`} onClick={() => setCoding(o)}>Enter code</button>   // story 1667 (board k3code)
          : o.status === "placed" ? null   // story #934: a new order is a tap target; Accept and Decline are on its sheet
          : <span className="mono ui-ticket-wait">{riderLine(o).split(" · ").map((part) => <span key={part}>{part}</span>)}</span>}
      </div>
    );
  };
  const state = gate ? (gate.open === null ? "Unknown" : gate.open ? "Open" : "Closed") : null;
  const dot = gate && <span className={gate.open ? "ui-state-dot on" : "ui-state-dot"} aria-hidden="true" />;
  const pastClose = !!gate && outsideHours(gate.opensAt, gate.closesAt, minute);   // after closing time the customer app shows "closed" whatever the switch says
  const gone = justCancelled(orders, seen.current, new Date());   // recomputed on every render; the minute tick re-renders, so the stamp leaves on its own
  const declined = gone.filter((o) => o.cancelled_by === "admin");   // story 1794: an admin's cancel also shows on New, where the kitchen may have had it
  const cancelledRow = (o: Order) => o.cancelled_by === "admin" ? (   // story 1794: the customer's Declined box; no reason text, it leaves after its minute
    <div key={o.id} role="status" className="ui-declined ui-ticket-declined">
      <p className="ui-declined-title">Order declined</p>
      <span className="mono ui-declined-when">No. {shortId(o.id)} · {hhmm(o.created_at)}</span>{lines(o)}
    </div>
  ) : (
    <div key={o.id} className="ui-ticket ui-ticket-cancelled">
      <div className="ui-ticket-open"><span className="ui-ticket-head"><span className="mono">No. {shortId(o.id)} · {hhmm(o.created_at)}</span></span>{lines(o)}</div>
      <span className="mono ui-ticket-wait">{cancelLine(o)}</span>
    </div>
  );
  const todayLine = <p className="mono ui-foot">Today · {done.length} done{tab === "kitchen" ? ` · ${formatRupees(onSlips)} cash today` : ""}</p>;

  const sheet = opened && opened.status === "placed" && (   // story #934: K3 order sheet over the New tab
    <OrderSheet order={opened} busy={busyId === opened.id} error={error}
      onAccept={() => void step(opened)}
      onDecline={async (reason) => { const failed = await onDecline(opened, reason); if (!failed) setOpenId(null); return failed; }}
      onClose={() => setOpenId(null)} />
  );
  if (opened && opened.status !== "placed") {   // K4: one ticket over the tabs
    const [word, cls] = stamp(opened.status);
    const next = nextStep(opened.status);
    return (
      <>
        <header className="ui-head">
          <button type="button" className="ui-back" aria-label={`Back to ${tab === "cooking" ? "cooking" : "new"} tickets`} onClick={() => setOpenId(null)}><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg></button>
          <h1>Ticket</h1>
          <span className="meta">No. {shortId(opened.id)}</span>
        </header>
        {error && <p role="alert" className="ui-note error">{error}</p>}
        <div className="ui-scroll">
          <section className="ui-slip ui-slip-pad" aria-label={`Order ${shortId(opened.id)}`}>
            <div className="ui-slip-body">
              <div className="ui-slip-head"><span>Placed {hhmm(opened.created_at)}</span></div>
              <div className="ui-slip-stamp"><span className={`ui-stamp ${cls}`}>{word}</span></div>
              {lines(opened)}
              {opened.instructions?.trim() && <><div className="ui-slip-rule" /><NoteBand text={opened.instructions.trim()} /></>}
            </div>
          </section>
        </div>
        <div className="ui-bottom">
          {next && <button type="button" className={stepClass(next.to)} aria-label={`${next.label} ${shortId(opened.id)}`} disabled={busyId === opened.id} onClick={() => void step(opened)}>{next.label}</button>}
        </div>
      </>
    );
  }
  const head = tab === "new" ? { h: "New", meta: state ? `${state} · ${fresh.length ? `${fresh.length} new` : "quiet"}` : `${fresh.length} new` }
    : tab === "cooking" ? { h: "Cooking", meta: state ? `${state} · ${cooking.length} on the stove` : `${cooking.length} on the stove` }
    : { h: "Today", meta: gate?.name ?? "" };   // story 1456 (board KD1): the header says the tab's word
  return (
    <>
      <header className="ui-head">
        <h1>{head.h}</h1>
        {head.meta && <span className="meta">{tab !== "kitchen" && dot}{head.meta}</span>}
      </header>
      {gate && (alerts === "ask" || alerts === "blocked") && (   // owner, 1 Dec: the answer is seen where the cook looks, with the one tap that fixes it
        <div role="status" className="ui-kalert">
          <span>{alerts === "ask" ? "New-order alerts are off on this phone." : "Alerts are blocked on this phone. Allow notifications in the phone's settings."}</span>
          {alerts === "ask" && <button type="button" className="ui-btn small" onClick={() => void turnOnAlerts()}>Turn on</button>}
        </div>
      )}
      {tab !== "new" && fresh.length > 0 && (() => {   // story #1275 (board K4-NewOrderBar): a new order shows on every tab; a tap opens New
        const oldest = Math.max(0, Math.floor((Date.now() - Math.min(...fresh.map((o) => new Date(o.created_at).getTime()))) / 60_000));
        return <button type="button" className="ui-newbar" onClick={() => setTab("new")}><b>{fresh.length === 1 ? "1 new order" : `${fresh.length} new orders`}</b><span>Oldest {oldest} min · See</span></button>;
      })()}
      {error && !sheet && <p role="alert" className="ui-note error">{error}</p>}
      {loading && orders.length === 0 && <div className="ui-pad"><Skeleton lines={3} /></div>}
      {tab === "new" && (fresh.length === 0 && declined.length === 0 ? (
        <div className="ui-scroll ui-center"><div className="ui-empty"><h2>No new tickets</h2><p className="ui-meta">No new orders. Keep this page open.</p>{todayLine}</div></div>
      ) : (
        <div className="ui-scroll ui-tickets">{declined.map(cancelledRow)}{fresh.map(row)}</div>
      ))}
      {tab === "cooking" && (
        <div className="ui-scroll ui-tickets">
          {gone.map(cancelledRow)}
          {cooking.length === 0 && ready.length === 0 && gone.length === 0 && <div className="ui-empty"><h2>Nothing on the stove</h2><p className="ui-meta">Accepted tickets come here. Start when the pan is on, Ready when it is packed.</p></div>}
          {cooking.map(row)}
          {ready.length > 0 && <section className="ui-group"><h2>Ready · give to the rider</h2>{ready.map(row)}</section>}
          {coding && <PickupCodeSheet orderId={coding.id} short={shortId(coding.id)} ticket={coding.items.map((i) => `${i.qty} × ${i.name}`).join(", ")} onHandedOver={() => onCodeHandedOver?.(coding)} onClose={closeCoding} />}
        </div>
      )}
      {tab === "kitchen" && (
        <div className="ui-scroll ui-today">
          {todayLine}
          {gate ? (
            <>
              <div className="ui-row ui-row-static ui-row-tall">
                <label htmlFor="open" className="ui-row-label"><span>Open for orders</span><span className="ui-row-sub mono">{gate.open === null ? "Could not read the kitchen." : !gate.open ? "Closed · customers see it now" : pastClose ? `Past ${gate.closesAt} · "closed" till opening time` : `${gate.closesAt ? `Till ${gate.closesAt} · off` : "Off"} shows "closed" at once`}</span></label>
                {gate.open === null ? <button type="button" className="ui-btn ghost small" onClick={gate.retry}>Try again</button>
                  : <input id="open" className="ui-switch" type="checkbox" role="switch" checked={gate.open} onChange={() => void gate.flipOpen()} />}
              </div>
              <DishList kitchenId={gate.kitchenId} />   {/* story 1456 (board KD1): the dishes first; cash and account after */}
              {cash.length > 0 && <section className="ui-group" aria-label="Cash from riders"><h2>Cash from riders</h2>{cash.map((r) => (
                <div key={r.rider_id} className="ui-row ui-row-static">
                  <span className="ui-row-label"><span>{riderName(r.rider_id)}</span><span className="ui-row-sub mono">{formatRupees(r.inHand)} in hand{r.handed > 0 ? ` · ${formatRupees(r.handed)} handed over` : ""}{r.older > 0 ? ` · older: ${formatRupees(r.older)}` : ""}</span></span>
                  <button type="button" className="ui-btn ghost small" aria-label={`Confirm hand-over ${riderName(r.rider_id)}`} disabled={r.inHand + r.older === 0} onClick={() => setAsking(r)}>Confirm hand-over</button>
                </div>
              ))}</section>}
              <Sheet open={!!asking} title="Confirm hand-over?" onClose={closeAsk}>
                {asking && <p className="ui-sheet-lead">{formatRupees(asking.inHand + asking.older)}{asking.older > 0 ? ` (${formatRupees(asking.older)} from older days)` : ""} handed over by {riderName(asking.rider_id)}. This cannot be undone.</p>}
                <div className="ui-sheet-acts">
                  <div className="ui-row-pair">
                    <button ref={notNow} type="button" className="ui-btn ghost big" onClick={closeAsk}>Not now</button>
                    <button type="button" className="ui-btn big" onClick={() => void handover()}>Confirm</button>
                  </div>
                </div>
              </Sheet>
              {handoverError && <p role="alert" className="ui-note error">{handoverError}</p>}
              <section className="ui-group" aria-label="Account"><h2>Account</h2>
                <div className="ui-row ui-row-static ui-row-tall" data-testid="signed-in-row">
                  <span className="ui-row-label"><span>Signed in as</span><span className="ui-row-sub mono">{gate.email ?? "This Google account"}</span></span>
                  <button type="button" className="ui-btn ghost small" onClick={gate.signOut}>Sign out</button>
                </div>
              </section>
              <button type="button" className="ui-row" onClick={() => window.dispatchEvent(new Event("gs-feedback"))}><span>Send feedback</span><span className="go" aria-hidden="true">›</span></button>
            </>
          ) : <p className="ui-meta ui-pad">The open switch and the dishes are on the kitchen app, after a Google sign-in.</p>}
        </div>
      )}
      <Tabs current={tab} tabs={[{ key: "new", label: "New", icon: "new", badge: fresh.length }, { key: "cooking", label: "Cooking", icon: "cooking" }, { key: "kitchen", label: "Today", icon: "kitchen" }]} onPick={setTab} />
      {sheet}
    </>
  );
}
