// The customer's side after placing, to the Ink v3 boards 05, 06 and 07 (story H10c, #193; stories #48 and S-C): the slip with its stamp, the tracker, the delivery question and the cash line.
import { RateCard, useOrderEnd } from "./RateCard";
import { SaySheet, type SayDish } from "./SaySheet";
import { WhyCancel } from "./WhyCancel";
import { clock12 } from "../lib/clock";
import { formatRupees } from "../lib/money";
import { shortId, statusLabel, trackerSteps } from "../lib/kitchen";
import { etaView, holdView, type Eta } from "../lib/eta";
import { myLater } from "../lib/later";
import type { OrderBill, PlacedOrder } from "../lib/orders";
import type { RiderCard } from "../lib/supabase";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isOnline, type Way, type Ways } from "../lib/payWays";
import { Timeline, TornTop } from "../ui";
import { AdjustLines } from "../ui/AdjustLines";
import { Rider } from "../ui/icons";
import { Go, Pair, type Part } from "../ui/Pair";
import { PayLine, PaySheet } from "../ui/PayUsing";
import { BackChevron } from "./BillScreen";
import { CancelSheet } from "./CancelSheet";
import { riderShortName } from "../lib/riderName";
import { useDeliveryCode } from "../lib/deliveryCode";
import { getClient } from "../lib/supabase";
import { myPack, type Packed } from "../lib/packPhoto";
import { agoText, lastSeenText, riderLink, type Point } from "../lib/riderMap";
import { useNowOnline } from "../lib/useNowOnline";
import type { LatLng } from "../lib/riderTrack";

type Props = {
  order: PlacedOrder;
  status: string;
  paidBy: string | null;
  bill?: OrderBill | null;   // story #1295: every amount the server took off has its own line, so the lines add up to the total
  confirmedAt: string | null;   // when the order closed, shown as the customer's local time
  placedAt: string;             // when the order was made (ISO)
  lines: { name: string; qty: number; paise: number }[];
  kitchenName: string;
  headWait?: boolean;   // the kitchen's name is not known yet: the header line stays empty
  kitchenPhone: string | null;
  address: string;
  error: string | null;         // the cancel line
  cancelledAt?: string | null;   // story 1745: when a cancelled order was cancelled
  backLabel?: string;           // story 1745: the header arrow of an order opened from History says where it goes
  supportPhone?: string | null;   // story 1658: the admin's number; none, no Call support
  onMenu: () => void;           // Back to menu, with an empty cart (a delivered or cancelled order; story 1434)
  onBack: () => void;           // the chevron: back to the menu
  onCancel: () => void;         // story B3, #904: allowed while the order is placed or accepted
  cancelling: boolean;
  rider: RiderCard | null;      // story D2: shown once a rider has the order
  atDoor?: boolean;             // story #922: the rider tapped Arriving
  times?: Record<string, string>;   // story 1507 (board ST1): when each step happened (status to ISO time), from the order's own events; a step with no entry shows no time
  onCall?: () => void;          // story H14: the Call tap is counted ("where is my food" calls)
  pay?: Pay;                    // story #552: an online order waits for its payment
  track?: Track;                // story #691: On the way, with the rider's place known
  eta?: Eta | null;             // story #1015: the server's delivery time
  declined?: { reason: string; at: string; by?: string | null } | null;   // story #934: the kitchen said no, in its own words
  dishes?: SayDish[]; fssai?: string | null; onAgain?: () => void;   // the dishes with their photos, for the questions; the kitchen's licence; the same order once more
  hadRider?: boolean;   // story 1680: the order had a rider (its rider_id), for the stars card when its own read fails
};
export type Track = { you: LatLng | null; rider: Point; name: string; phone: string | null };   // story 1497: `you` is the order's own drop point; null when the order has none
export type Pay = {
  state: "ready" | "starting" | "checking" | "waiting" | "failed" | "unsure" | "paid";
  way: Way;
  ways: Ways | null;            // CR-0075: another way is one tap on the line away, also cash
  error: string | null;
  onPay: () => void; onCash: () => void; onWay: (w: Way) => void;
};

// CR-0089: one card for the rider: his drawing, his name, and the way to the map (Google Maps, from him to the order's pin) when his place is known; else that he can be called.
function RiderCardRow({ name, track }: { name: string; track: Track | null }) {
  const { now, online } = useNowOnline();
  const words = (sub: string) => <><Rider width={58} /><span className="w"><b><i>{name}</i>{" is bringing your order"}</b><span>{sub}</span></span></>;
  if (!track) return <div className="ui-ridercard" data-testid="rider-card">{words("You can call him any time")}</div>;
  return (
    <a className="ui-ridercard" data-testid="rider-card" href={riderLink(track.rider, track.you)} target="_blank" rel="noopener noreferrer">
      {words(online ? (now - Date.parse(track.rider.at) > 60_000 ? `See him on the map · updated ${agoText(track.rider.at, now)}` : "See him on the map") : lastSeenText(track.rider.at, now))}<span className="go" aria-hidden="true">›</span>
    </a>
  );
}

// The customer says it in his words: the kitchen's "Ready" is "Ready, rider picks up", the last step is "Delivered".
const STEP_WORDS: Record<string, string> = { ready: "Ready, rider picks up", delivered: "Delivered" };
const STAMP: Record<string, string> = { placed: "placed", accepted: "accepted", preparing: "cooking", ready: "ready", out_for_delivery: "out", delivered: "delivered", cancelled: "cancelled" };

export function PlacedScreen({ order, status, paidBy, bill, confirmedAt, placedAt, lines, kitchenName, headWait, kitchenPhone, address, error, onMenu, onBack, backLabel, cancelledAt, supportPhone, onCancel, cancelling, rider, onCall, pay, track, atDoor, times, declined, eta, hadRider, dishes, fssai, onAgain }: Props) {
  const dropCode = useDeliveryCode(order.id, status);   // story 1668: null unless the server answers a code
  // CR-0147, asleep: the kitchen's photo of the packed food. It is taken just after Ready, so it is looked for again a minute and a half later.
  const [packed, setPacked] = useState<Packed | null>(null), onWay = status === "ready" || status === "out_for_delivery";
  useEffect(() => { setPacked(null); if (!onWay) return; let on = true; const look = () => void myPack(getClient(), order.id).then((x) => { if (on && x) setPacked(x); }, () => undefined), again = setTimeout(look, 90_000); look(); return () => { on = false; clearTimeout(again); }; }, [order.id, onWay]);
  const riderPhone = (status === "out_for_delivery" ? track?.phone ?? rider?.phone : status === "ready" ? rider?.phone : null) || null;   // the track exists only on the way; the rider card is there from ready
  const [askCancel, setAskCancel] = useState(false), [choosing, setChoosing] = useState(false);   // story #1227: the cancel sheet. CR-0075: the sheet with the ways to pay
  const wasCancelling = useRef(false);
  useEffect(() => { if (wasCancelling.current && !cancelling) setAskCancel(false); wasCancelling.current = cancelling; }, [cancelling]);   // the answer is here: the sheet goes, the page says what it was
  const steps = trackerSteps(status);
  const { now, online } = useNowOnline();
  const lastShown = useRef<{ id: string; min?: number }>({ id: order.id });   // item 33b: the last minute shown for this order
  if (lastShown.current.id !== order.id) lastShown.current = { id: order.id };
  const [asked, setAsked] = useState(false);   // CR-0147, part 7: he asked for a later time; until the food is ready the line under the minutes says so
  useEffect(() => { let on = true; void myLater(getClient(), order.id).then((x) => { if (on) setAsked(!!x); }, () => undefined); return () => { on = false; }; }, [order.id]);
  const timed = holdView(etaView(eta, now, status), lastShown.current.min, status), view = asked && timed.kind === "time" && timed.line === "On time" && ["placed", "accepted", "preparing"].includes(status) ? { ...timed, line: "As you asked" } : timed, fine = view.kind === "time" && (view.line === "On time" || view.line === "As you asked");
  if (view.kind === "time") lastShown.current.min = view.min;
  const placed = new Date(placedAt);
  const delivered = status === "delivered";
  const cancelled = status === "cancelled";
  const refund = cancelled && (pay?.state === "paid" || !!order.money);   // story #1793: money was taken online, so it is coming back. #2076: a payment row says so too
  const gone = cancelled && !declined;   // story 1745: the customer's own cancel; a declined order keeps its own page
  const unpaid = pay && status === "placed" && pay.state !== "paid" ? pay : null, checking = unpaid?.state === "checking", retry = unpaid?.state === "failed" || unpaid?.state === "unsure";   // CR-0196: an online order is not placed until it is paid
  const title = checking ? "Checking your payment" : unpaid ? "Pay to place your order" : status === "placed" ? "Order placed" : cancelled ? (declined ? (declined.by === "admin" ? "Cancelled" : "Declined") : "Your order") : "Your order";
  const mayCancel = status === "placed" || status === "accepted";
  const riderName = rider?.name ?? track?.name ?? null, onMap = status === "out_for_delivery" && !atDoor ? track ?? null : null;
  const end = useOrderEnd(order.id, delivered || gone, hadRider), [saying, setSaying] = useState(false);
  const saidDish = dishes?.find((d) => (end.saved?.said.food?.dishes.length ? end.saved.said.food.dishes.includes(d.id) : dishes.length === 1)) ?? dishes?.find((d) => d.photo);
  const support: Part[] = supportPhone ? [{ icon: "call", word: "Call support", href: `tel:${supportPhone}` }] : [], again: Part = { icon: "bag", word: "Order again", onClick: onAgain ?? onMenu };
  const mainIs = (p: Part): Part => ({ ...p, kind: "main" });
  const cancelPart: Part = { icon: "close", word: "Cancel", say: "Cancel order", kind: "warn", onClick: () => setAskCancel(true) };
  const foot: Part[] =
    checking ? [{ ...cancelPart, kind: "asleep", off: true }, { icon: "retry", word: "Try again", kind: "asleep", off: true }]
    : unpaid ? [cancelPart, { icon: unpaid.state === "waiting" ? "out" : retry ? "retry" : "check", word: unpaid.state === "waiting" ? "Open the app" : retry ? "Try again" : "Pay now", kind: "main", busy: unpaid.state === "starting", onClick: unpaid.onPay }]
    : declined ? []
    : gone ? [...support, { icon: "chat", word: "Share feedback", kind: "main", onClick: () => window.dispatchEvent(new Event("gs-feedback")) }]
    : delivered ? (end.paidBack !== null ? [...support, mainIs(again)] : end.low ? (supportPhone ? [again, mainIs(support[0])] : [mainIs(again)]) : end.sent ? [...support, mainIs(again)]
      : [...support, { icon: "chat", word: "Share feedback", kind: end.starred ? "main" : "asleep", off: !end.starred, onClick: () => setSaying(true) }])
    : [...(mayCancel ? [cancelPart] : []),
       ...(riderPhone ? [{ icon: "call", word: "Call the rider", href: `tel:${riderPhone}`, onClick: onCall } as Part] : kitchenPhone && status !== "ready" && status !== "out_for_delivery" ? [{ icon: "call", word: "Call the kitchen", href: `tel:${kitchenPhone}` } as Part] : [])];
  const line = error ?? (unpaid && !checking && unpaid.state !== "failed" ? unpaid.error : null);   // failed says itself: Not paid yet, Nothing was charged, Try again
  const dayMonth = placed.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <>
      <header className="ui-head">
        <BackChevron label={backLabel ?? "Back to menu"} onClick={onBack} />
        <h1>{title}</h1>
        {!delivered && !cancelled && status !== "placed" ? online ? <span className="meta ui-livemark"><span aria-hidden="true" className="ui-live-dot" />Live</span> : <span className="meta">Offline</span> : null}
        {supportPhone && <a href={`tel:${supportPhone}`} className="ui-link ui-help">Help</a>}   {/* story 1660: one door for help, right of the Live mark */}
      </header>
      <div className="ui-scroll ui-order">
        <div className="ui-under" aria-hidden="true" />
        {!online && <p role="status" className="ui-offline">No connection. This page shows your last update and catches up when you are back online.</p>}   {/* bug #1228 */}
        <section className="ui-slip ui-slip-pad" data-theme="day" aria-label={delivered ? "Order, delivered" : "Order"}>
          <TornTop />
          <div className="ui-slip-body">
            <div className="ui-slip-head"><span>{headWait ? "" : kitchenName}</span><span>{`No. ${shortId(order.id)}`}</span></div>
            <div className="ui-slip-stamp"><span className={`ui-stamp ${unpaid && !checking ? "unpaid" : STAMP[status] ?? "placed"}`}>{checking ? "Checking" : unpaid ? "Not paid" : declined ? (declined.by === "admin" ? "Cancelled" : "Declined") : statusLabel(status)}</span></div>
            {unpaid && <p className="ui-clock ui-eta-by ui-unpaid-line" role="status">{checking ? "Asking your bank. Do not pay again." : unpaid.state === "unsure" ? "We could not confirm your payment" : "The kitchen gets it when you pay"}</p>}
            {!unpaid && !cancelled && !delivered && view.kind === "time" && <><p className="display ui-eta-big">{view.min} min</p><p className={fine ? "ui-clock ui-eta-line" : "ui-clock ui-eta-line ui-eta-wait"} role="status">{!fine && <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor" /></svg>}{view.line}</p></>}
            {!unpaid && !cancelled && !delivered && view.kind === "working" && <p className="ui-clock ui-eta-by">Working out the time</p>}
            {gone && cancelledAt && <p className="ui-clock">Cancelled at <b>{clock12(new Date(cancelledAt))}</b> · {dayMonth}</p>}
            {delivered && confirmedAt && <p className="ui-clock">At your door <b>{clock12(new Date(confirmedAt))}</b> · {dayMonth}</p>}
            <div className="ui-slip-rule" />
            <div className="ui-slip-lines">
              {lines.map((l) => <div key={l.name}><span>{l.qty} × {l.name}</span><span>{formatRupees(l.paise).replace("₹", "")}</span></div>)}
              {(bill?.fees?.delivery_paise ?? 0) === 0 && <div><span>Delivery</span><span>Free</span></div>}
              <AdjustLines bill={bill} plain />
            </div>
            <div className="ui-slip-rule" />
            <div className="ui-slip-total"><b>{delivered && end.paidBack !== null ? "Paid back" : refund ? "Coming back to you" : declined || cancelled ? "Nothing to pay" : pay?.state === "paid" ? "Paid online" : pay ? "To pay online" : delivered && paidBy === "cash" ? "Cash paid" : delivered && paidBy === "upi_door" ? "Paid by UPI at the door" : delivered ? "Paid at the door" : "To pay at door"}</b><span>{declined || cancelled ? formatRupees(refund ? order.total_paise : 0) : formatRupees(order.total_paise)}</span></div>
            {fssai && <div className="ui-slip-licence"><span>FSSAI {fssai}</span><span>Food licence</span></div>}   {/* CR-0157: the licence of the kitchen that cooks stands on every bill */}
          </div>
        </section>
        <div className="ui-after">
          {dropCode && (
            <section className="ui-dropcode" data-testid="delivery-code">   {/* CR-0091: at the door the code comes first, on yellow */}
              <div><h2>Delivery code</h2><p>Tell it to the rider when the food is in your hands.</p></div>
              <span className="mono ui-dropcode-digits">{dropCode}</span>
            </section>
          )}
          {packed && (status === "ready" || status === "out_for_delivery") && <section className="ui-packed" aria-label="Your food, packed"><img src={packed.url} alt="" onError={() => setPacked(null)} /><span><b>Your food, packed</b><small>Photo from the kitchen, {agoText(packed.at, now)}</small></span></section>}
          {riderName && (status === "ready" || status === "out_for_delivery") && <RiderCardRow name={riderShortName(riderName)} track={onMap} />}
          {!cancelled && !delivered && <Timeline rows={3} steps={steps.map((x) => (atDoor && x.status === "out_for_delivery" ? "Rider at your door" : STEP_WORDS[x.status] ?? x.label))} current={unpaid ? -1 : steps.findIndex((x) => x.state === "current")} label="Order progress"
            right={unpaid ? undefined : steps.map((x) => (x.state === "current" ? "Now" : x.state !== "todo" && times?.[x.status] ? clock12(new Date(times[x.status])) : null))} />}   {/* story 1324 (PL6, PL4): three rows; story 1675: none on a delivered order, the stamp says it */}
          {!delivered && !cancelled && address && <p className="mono ui-addr ph-no-capture">{address}</p>}
          {delivered && <RateCard end={end} photo={saidDish?.photo ?? null} />}
          {gone && <WhyCancel end={end} />}
          {declined ? (
            <>
              <div role="status" className="ui-declined">
                <p><strong>{declined.by === "admin" ? "GoServe cancelled this order." : `${kitchenName || "The kitchen"} could not take this order.`}</strong></p>
                {(declined.by !== "admin" || declined.reason.trim()) && <p>“{declined.reason}”</p>}   {/* story 1792: GoServe's cancel with no words shows no empty quotes */}
                {refund && <><p>You paid {formatRupees(order.total_paise)} online.</p><p>{order.refunded ? `We sent your ${formatRupees(order.total_paise)} back. Your bank may take 5 to 7 days.` : `We are sending your ${formatRupees(order.total_paise)} back.`}</p></>}
                <p className="mono ui-declined-when">{declined.by === "admin" ? "Cancelled" : "Declined"} {clock12(new Date(declined.at))} · {Math.max(0, Math.round((Date.parse(declined.at) - placed.getTime()) / 60_000))} min after you ordered</p>
              </div>
              {!refund && <p className="ui-meta">{pay ? "If your money was taken, we will send it back." : "Nothing was charged."}</p>}   {/* story #1261: a pay-at-door order never talks about paying online */}
            </>
          ) : null}
        </div>
      </div>
      {mayCancel && askCancel && <CancelSheet paid={pay?.state === "paid" ? order.total_paise : null} unsure={pay?.state === "unsure"} onKeep={() => setAskCancel(false)} busy={cancelling} onYes={onCancel} />}
      {choosing && unpaid?.ways && <PaySheet ways={unpaid.ways} value={unpaid.way} last={null} total={order.total_paise} onPick={(w) => { setChoosing(false); if (isOnline(w)) unpaid.onWay(w); else unpaid.onCash(); }} onClose={() => setChoosing(false)} />}
      {saying && delivered && <SaySheet stars={end.stars} hasRider={end.hasRider} riderName={end.saved?.rider_name ?? null} dishes={dishes ?? []} said={end.saved?.said ?? {}} onSay={end.say} onPhoto={end.photo} onClose={() => setSaying(false)} />}
      <div className="ui-bottom">   {/* CR-0089, 0090: one bar, at most two answers */}
        {line && <p role="alert" className="ui-foot-line">{line}</p>}
        {unpaid && <PayLine way={unpaid.way} label={checking ? "Asking your bank" : unpaid.state === "waiting" ? "Finish in" : unpaid.state === "failed" ? "Nothing was charged" : unpaid.state === "unsure" ? "If money left your account, it is not lost" : "Pay using"} amount={formatRupees(order.total_paise)} rests={unpaid.state === "starting" || checking} onOpen={unpaid.ways && !checking ? () => setChoosing(true) : undefined} />}
        {foot.length > 0 && <Pair parts={foot} />}
        {declined && <Go onClick={onMenu}>Order something else</Go>}
      </div>
    </>
  );
}
