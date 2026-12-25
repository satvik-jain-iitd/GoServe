// The kitchen app (CR-0105 to 0112): New, Cooking and Today. The cook answers on the slip itself; there is no page behind a slip. Its parts and measures are in ui/Staff.tsx and staff.css.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cookingTickets, deliveredToday, justCancelled, newTickets, nextStep, readyTickets, type Order } from "../lib/kitchen";
import { beforeOpening, clock, dayState, firstOut, leftOf, no4, riderCalled, riderWords, waitingMin, type NoCode } from "../lib/kitchenDay";
import { listRiders, type RiderListRow } from "../lib/admin";
import { useBackCloses } from "../lib/back";
import { codeWords, useCodeSwitch } from "../lib/handoverCode";
import { ringOnce, startRing, unlockSound } from "../lib/push";
import { fetchDishVeg, getClient } from "../lib/supabase";
import { useAlertLink, useAlerts } from "../lib/useAlerts";
import { useNowOnline } from "../lib/useNowOnline";
import { Tabs, Waiting } from "../ui";
import { Rider } from "../ui/icons";
import { Pair, type Part } from "../ui/Pair";
import { Note, Quiet, Sign, Slip, StaffPage, StaffTop } from "../ui/Staff";
import { DeclineSheet } from "./DeclineSheet";
import type { KitchenGateState } from "./KitchenGate";
import { KitchenToday } from "./KitchenToday";
import { PickupCodeSheet } from "./PickupCodeSheet";
import { kitchenLater, type KitchenLater } from "../lib/later";
import { packOn } from "../lib/packPhoto";
import { PackSheet } from "./KitchenAsleep";

type Tab = "new" | "cooking" | "kitchen";
type Props = {
  orders: Order[]; loading: boolean; error: string | null; busyId: string | null;
  onStep: (order: Order, to: string) => Promise<{ code: string; message: string } | null>;
  onDecline: (order: Order, code: NoCode, dishes: string[], words: string) => Promise<string | null>;
  onCashTaken?: (ids: string[]) => void;
  onCodeHandedOver?: (order: Order) => void;   // story 1667: the right rider code moved the order On the way
  gate: KitchenGateState | null;   // null in the demo console: no open switch, no dishes
};
const TRY_AGAIN = new Set(["network", "unknown"]);   // we do not know whether it was saved; any other answer has its own words

export function KitchenScreen({ orders, loading, error, busyId, onStep, onDecline, onCashTaken, onCodeHandedOver, gate }: Props) {
  const [tab, setTab] = useState<Tab>("new"), { now, online } = useNowOnline();
  const fresh = newTickets(orders), cooking = firstOut(cookingTickets(orders) as (Order & { ready_by?: string | null })[]), ready = readyTickets(orders);
  const seen = useRef(new Set<string>());   // #230: slips the cook had on Cooking; one that turns cancelled stays a minute with a stamp
  cooking.forEach((o) => seen.current.add(o.id)); ready.forEach((o) => seen.current.add(o.id));
  const gone = justCancelled(orders, seen.current, new Date(now)), done = deliveredToday(orders, new Date(now), gate ? { opens: gate.opensAt, closes: gate.closesAt } : null) as Order[];
  const minute = String(Math.floor(now / 60_000));
  const [riders, setRiders] = useState<RiderListRow[]>([]);
  useEffect(() => { if (tab === "new" || !gate) return; listRiders(getClient()).then(setRiders).catch(() => undefined); }, [tab, !!gate, minute]);   // eslint-disable-line react-hooks/exhaustive-deps   // names and places for the slips and the cash, read again each minute
  const codeOn = useCodeSwitch("pickup_code_on", tab === "cooking" && ready.some((o) => !!o.rider_id), minute);
  const dishes = [...new Set([...fresh, ...cooking, ...ready].flatMap((o) => o.items.map((i) => i.menu_item_id)))].sort().join(","), [veg, setVeg] = useState<Record<string, boolean>>({});   // CR-0190: the green or brown mark on every slip; read again when a new dish stands on one
  useEffect(() => { if (gate && dishes) fetchDishVeg(dishes.split(",")).then((v) => setVeg((cur) => ({ ...cur, ...v })), () => undefined); }, [dishes, !!gate, minute]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [coding, setCoding] = useState<Order | null>(null), closeCoding = useCallback(() => setCoding(null), []);
  const [saying, setSaying] = useState<Order | null>(null), [failed, setFailed] = useState<{ id: string; line: string } | null>(null);
  useBackCloses(tab !== "new" && !coding && !saying, () => setTab("new"));

  // An alert on the phone for every new order (the server decides, notices.sql) and, while this app is open, a loud ring that repeats until no order waits for an answer. Staff only (the demo console has no gate).
  const staff = !!gate, { state: alerts, turnOn } = useAlerts("kitchen", staff), scrollTo = useRef<string | null>(null);
  useAlertLink(staff ? "kitchen" : undefined, (l) => { if (l.order) { scrollTo.current = l.order; setTab("new"); } });
  useEffect(() => {   // the alert leads to its slip, on whichever page it stands now
    const id = scrollTo.current, o = id ? orders.find((x) => x.id === id) : null;
    if (!o) return;
    scrollTo.current = null;
    setTab(o.status === "placed" ? "new" : "cooking");
    requestAnimationFrame(() => document.getElementById(`slip-${o.id}`)?.scrollIntoView({ block: "center" }));
  }, [orders, tab]);
  useEffect(() => { if (!staff) return; const k = () => unlockSound(); window.addEventListener("pointerdown", k, { once: true }); return () => window.removeEventListener("pointerdown", k); }, [staff]);   // any tap lets the ring sound
  const waiting = fresh.length > 0;
  useEffect(() => (staff && waiting ? startRing(ringOnce) : undefined), [staff, waiting]);

  // CR-0147, asleep: the photo of the packed food is asked for only where customers often say Wrong or missing. Ready is saved first.
  const [packs, setPacks] = useState(false), [packing, setPacking] = useState<Order | null>(null), hour = Math.floor(now / 3_600_000), kid = gate?.kitchenId;
  useEffect(() => { if (!kid) return; let on = true; void packOn(getClient(), kid).catch(() => false).then((x) => { if (on) setPacks(x); }); return () => { on = false; }; }, [kid, hour]);
  // CR-0147, part 7: an order with a time says for when, and when to start. Read again whenever the list of orders changes; without an answer an order looks like every other.
  const [later, setLater] = useState<KitchenLater>({}), laterKey = orders.filter((o) => ["placed", "accepted", "preparing"].includes(o.status)).map((o) => o.id).join();
  useEffect(() => { if (!kid) return; let on = true; void kitchenLater(getClient(), kid).then((x) => { if (on) setLater(x); }, () => undefined); return () => { on = false; }; }, [kid, laterKey]);
  const step = async (o: Order) => {
    const next = nextStep(o.status);
    if (!next) return;
    setFailed(null);
    const no = await onStep(o, next.to);
    if (!no && next.to === "ready" && packs) setPacking(o);
    if (no) setFailed({ id: o.id, line: TRY_AGAIN.has(no.code) ? `Could not save. Tap ${next.label} again.` : no.message });
  };
  const slip = (o: Order & { ready_by?: string | null; accepted_at?: string | null }) => {
    const no = no4(o.id), busy = busyId === o.id, note = o.instructions?.trim(), next = nextStep(o.status), common = { id: `slip-${o.id}`, no, items: o.items, veg, note, label: `Order ${no}`, error: failed?.id === o.id ? failed.line : null };
    if (o.status === "placed") return (
      <Slip key={o.id} {...common} time={later[o.id]?.time ?? `${waitingMin(o, now)} min`} small={later[o.id] ? undefined : "waiting"} rider={later[o.id] && <Note>{later[o.id].note}</Note>}>
        <Pair parts={[{ icon: "close", word: "Decline", say: `Decline ${no}`, kind: "warn", off: !online, onClick: () => setSaying(o) }, { icon: "check", word: "Accept", say: `Accept ${no}`, kind: "main", busy, off: !online, onClick: () => void step(o) }]} />
      </Slip>
    );
    if (next) {
      const left = leftOf(o, now), cookingNow = o.status === "preparing";
      return <Slip key={o.id} {...common} time={left?.words} late={left?.late} part={cookingNow && left ? left.part : null} rider={!cookingNow && later[o.id] && <Note>{later[o.id].note}</Note>}>
        <Pair parts={[{ icon: cookingNow ? "check" : undefined, mark: cookingNow ? undefined : <Sign name="flame" size={21} stroke={2} />, word: next.label, say: `${next.label} ${no}`, kind: cookingNow ? "main" : undefined, busy, off: !online, onClick: () => void step(o) }]} />
      </Slip>;
    }
    const r = riders.find((x) => x.user_id === o.rider_id), name = riderCalled(riders, o.rider_id);
    const who = o.rider_id ? riderWords(name, r, gate ?? { lat: null, lng: null }, now) : "Looking for a rider";
    const enter: Part[] = o.rider_id && codeOn ? [{ mark: <Sign name="key" size={21} stroke={2} />, word: "Enter his code", say: `Enter his code ${no}`, kind: "main", onClick: () => setCoding(o) }] : [];
    return <Slip key={o.id} {...common} rider={<div className="ks-rider"><Rider width={50} /><div>{who}<small>{!o.rider_id ? "Keep it warm" : codeOn ? `He tells you a ${codeWords(6)}` : "Give it to him when he comes"}</small></div></div>}>{enter.length > 0 && <Pair parts={enter} />}</Slip>;
  };
  const cancelled = (o: Order) => <Slip key={o.id} no={no4(o.id)} label={`Order ${no4(o.id)}, cancelled`} stamp="Cancelled" items={o.items} veg={veg} bad note={o.cancelled_by === "admin" ? "GoServe cancelled. Stop cooking." : o.cancelled_by === "rider" ? "It was not taken at the door." : "The customer cancelled. Stop cooking."} />;

  const day = gate && gate.open !== null ? dayState({ open: gate.open, busyUntil: gate.busyUntil, opensAt: gate.opensAt, closesAt: gate.closesAt, outside: gate.outside }, now) : null;
  const state = online && day ? { word: day.state === "open" ? "Open" : day.state === "busy" ? "Busy" : "Closed", on: day.state !== "closed" } : null;
  const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
  const sub = !online ? "No internet" : tab === "new" ? (fresh.length ? `${many(fresh.length, "order", "orders")} to answer` : done.length ? `${many(done.length, "order", "orders")} done today` : "No orders done yet")
    : tab === "cooking" ? ([cooking.length && `${cooking.length} to make`, ready.length && `${ready.length} to hand over`].filter(Boolean).join(", ") || "Nothing to make")
    : gate?.open === null ? gate.name : gate?.outside && beforeOpening(gate.opensAt, now) && !done.length ? `The kitchen opens at ${clock(gate.opensAt!)}` : done.length ? `${many(done.length, "order", "orders")} done` : "No orders done yet";
  const news = tab !== "new" && fresh.length > 0 && <button type="button" className="ks-news" onClick={() => setTab("new")}><Sign name="bell" size={24} stroke={2} /><span>{many(fresh.length, "new order", "new orders")}</span><span>{Math.max(...fresh.map((o) => waitingMin(o, now)))} min ›</span></button>;
  const top: ReactNode = !online ? <div className="ks-news" role="status"><Sign name="gone" size={24} stroke={2} /><span>No internet<small>New orders cannot reach this phone. It tries again by itself.</small></span></div>
    : tab === "new" && gate && (alerts === "ask" || alerts === "blocked") ? (
      <div className="ks-card y" role="status"><h2>This phone will not ring</h2><p>{alerts === "ask" ? "Alerts are off. You would miss new orders." : "Alerts are blocked. Allow them for GoServe in the phone's settings."}</p>
        {alerts === "ask" && <Pair parts={[{ icon: "bell", word: "Turn on alerts", kind: "main", onClick: () => void turnOn() }]} />}</div>
    ) : news;
  const cannot = tab === "kitchen" && gate?.open === null;
  const list = tab === "new" ? [...gone.filter((o) => o.cancelled_by === "admin").map(cancelled), ...fresh.map(slip)] : [...gone.map(cancelled), ...cooking.map(slip), ...ready.map(slip)];
  return (
    <>
      <StaffTop title={tab === "new" ? "New" : tab === "cooking" ? "Cooking" : "Today"} sub={sub} state={tab === "kitchen" ? null : state} />
      {loading && orders.length === 0 ? <Waiting />
        : cannot ? <StaffPage><Quiet sign="retry" title="Could not load">Check your internet and try again.</Quiet></StaffPage>
        : tab === "kitchen" ? (gate ? <KitchenToday top={top} gate={gate} orders={orders} done={done} riders={riders} now={now} onCashTaken={(ids) => onCashTaken?.(ids)} />
          : <StaffPage><Quiet sign="flame" title="Today">Open, Busy, Closed and the dishes are in the kitchen app, after a sign-in.</Quiet></StaffPage>)
        : (
          <StaffPage cue="orders">
            {top}
            {error && !failed && <p role="alert" className="ui-field-error">{error}</p>}
            {list.length > 0 ? list : tab === "new"
              ? <Quiet sign="bell" title="No new orders" act={<button type="button" onClick={() => { unlockSound(); ringOnce(); }}><Sign name="sound" size={22} stroke={2} />Try the sound</button>}>This phone rings when an order comes.</Quiet>
              : <Quiet sign="flame" title="Nothing on the stove">Orders you accept come here.</Quiet>}
          </StaffPage>
        )}
      {cannot && <div className="ks-foot"><Pair parts={[{ icon: "retry", word: "Try again", kind: "main", onClick: () => gate!.retry() }]} /></div>}
      <Tabs current={tab} tabs={[{ key: "new", label: "New", icon: "new", badge: fresh.length }, { key: "cooking", label: "Cooking", icon: "cooking" }, { key: "kitchen", label: "Today", icon: "kitchen" }]} onPick={setTab} />
      {saying && <DeclineSheet order={saying} onDecline={(code, dishes, words) => onDecline(saying, code, dishes, words)} onClose={() => setSaying(null)} />}
      {packing && kid && <PackSheet key={packing.id} kitchen={kid} order={packing.id} no={no4(packing.id)} ticket={packing.items.map((i) => (i.qty > 1 ? `${i.qty} × ${i.name}` : i.name)).join(", ")} onClose={() => setPacking(null)} />}
      {coding && <PickupCodeSheet orderId={coding.id} no={no4(coding.id)} ticket={coding.items.map((i) => `${i.qty} × ${i.name}`).join(", ")} rider={riderCalled(riders, coding.rider_id)} phone={riders.find((x) => x.user_id === coding.rider_id)?.phone ?? null} onHandedOver={() => onCodeHandedOver?.(coding)} onClose={closeCoding} />}
    </>
  );
}
