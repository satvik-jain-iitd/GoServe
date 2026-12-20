// The customer's side after placing, to the Ink v3 boards 05, 06 and 07 (story H10c, #193; stories #48 and S-C): the slip with its stamp, the tracker, the delivery question and the cash line.
import { RateCard } from "./RateCard";
import { formLink, formTapped } from "../lib/feedbackForm";
import { clock12 } from "../lib/clock";
import { formatRupees } from "../lib/money";
import { shortId, statusLabel, trackerSteps } from "../lib/kitchen";
import { etaView, holdView, type Eta } from "../lib/eta";
import type { OrderBill, PlacedOrder } from "../lib/orders";
import type { RiderCard } from "../lib/supabase";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PAY_WINDOW_S, PAY_METHODS, type PayMethod } from "../lib/payments";
import { devHelperOn } from "../lib/payGateway";
import { Timeline, TornTop } from "../ui";
import { AdjustLines } from "../ui/AdjustLines";
import { BackChevron } from "./BillScreen";
import { CancelSheet } from "./CancelSheet";
import { riderShortName } from "../lib/riderName";
import { useDeliveryCode } from "../lib/deliveryCode";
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
  pin: string | null;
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
  who?: { name?: string | null; phone?: string | null };
  hadRider?: boolean;   // story 1680: the order had a rider (its rider_id), for the stars card when its own read fails   // story 2003: filled into the feedback form when known
};
export type Track = { you: LatLng | null; rider: Point; name: string; phone: string | null };   // story 1497: `you` is the order's own drop point; null when the order has none
export type Pay = {
  state: "ready" | "starting" | "waiting" | "failed" | "paid";
  method: PayMethod;
  startedAt: string | null;     // when the order was placed, for the 15 minute countdown (null after a refresh)
  error: string | null;
  onPay: () => void; onCash: () => void; onSimulate: () => void;
};

const placeholderGone = import.meta.env.VITE_PAYMENTS_PROVIDER === "razorpay";
// Story 1053 (boards T4, T5; before: #691 T2, T3): one rider row, no map in the page. A tap opens the full-screen map. The words refresh every 10 s; with no connection the row says when the rider was last seen.
const MAP_ICON = <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z" /><path d="M9 3v15M15 6v15" /></svg>;
const GO = <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>;
// Story 1498 (owner, 14 Nov 2026): the row looks as before; the tap opens Google Maps, the route from the rider to the order's pin.
function RiderRow({ t }: { t: Track }) {
  const { now, online } = useNowOnline();
  return (
    <a className="ui-locrow ui-riderrow" aria-label="See the rider on Google Maps" href={riderLink(t.rider, t.you)} target="_blank" rel="noopener noreferrer">
      <span className="ui-locrow-icon">{MAP_ICON}</span>
      <span className="ui-locrow-words">
        <span className="ui-locrow-title">See your rider on the map</span>
        <span className="ui-locrow-sub mono">{online ? `updated ${agoText(t.rider.at, now)}` : `No connection · ${lastSeenText(t.rider.at, now)}`}</span>
      </span>
      <span className="ui-locrow-go">{GO}</span>
    </a>
  );
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
function Countdown({ startedAt }: { startedAt: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!startedAt) return <p className="ui-wait">Waiting for payment</p>;
  return <p className="ui-wait">Waiting for payment · {mmss(Math.max(0, PAY_WINDOW_S - Math.floor((now - new Date(startedAt).getTime()) / 1000)))}</p>;
}

// The customer says it in his words: the kitchen's "Ready" is "Ready, rider picks up", the last step is "Delivered".
const STEP_WORDS: Record<string, string> = { ready: "Ready, rider picks up", delivered: "Delivered" };
const STAMP: Record<string, string> = { placed: "placed", accepted: "accepted", preparing: "cooking", ready: "ready", out_for_delivery: "out", delivered: "delivered", cancelled: "cancelled" };

export function PlacedScreen({ order, status, paidBy, bill, confirmedAt, placedAt, lines, kitchenName, headWait, pin, kitchenPhone, address, error, onMenu, onBack, backLabel, cancelledAt, supportPhone, onCancel, cancelling, rider, onCall, pay, track, atDoor, times, declined, eta, who, hadRider }: Props) {
  const dropCode = useDeliveryCode(order.id, status);   // story 1668: null unless the server answers a code
  const riderPhone = (status === "out_for_delivery" ? track?.phone ?? rider?.phone : status === "ready" ? rider?.phone : null) || null;   // the track exists only on the way; the rider card is there from ready
  const [askCancel, setAskCancel] = useState(false);   // story #1227: the cancel sheet
  const steps = trackerSteps(status);
  const { now, online } = useNowOnline();
  const lastShown = useRef<{ id: string; min?: number }>({ id: order.id });   // item 33b: the last minute shown for this order
  if (lastShown.current.id !== order.id) lastShown.current = { id: order.id };
  const view = holdView(etaView(eta, now, status), lastShown.current.min, status);
  if (view.kind === "time") lastShown.current.min = view.min;
  const placed = new Date(placedAt);
  const delivered = status === "delivered";
  const cancelled = status === "cancelled";
  const refund = cancelled && pay?.state === "paid";   // story #1793: money was taken online, so it is coming back
  const gone = cancelled && !declined;   // story 1745: the customer's own cancel; a declined order keeps its own page
  const title = status === "placed" ? "Order placed" : cancelled ? (declined ? (declined.by === "admin" ? "Cancelled" : "Declined") : "Your order") : "Your order";
  const head = headWait ? "" : [kitchenName, pin].filter(Boolean).join(" · ");
  return (
    <>
      <header className="ui-head">
        <BackChevron label={backLabel ?? "Back to menu"} onClick={onBack} />
        <h1>{title}</h1>
        {!delivered && !cancelled && status !== "placed" ? online ? <span className="meta ui-livemark"><span aria-hidden="true" className="ui-live-dot" />Live</span> : <span className="meta">Offline</span> : null}
        {supportPhone && <a href={`tel:${supportPhone}`} className="ui-link ui-help">Help</a>}   {/* story 1660: one door for help, right of the Live mark */}
      </header>
      <div className="ui-scroll">
        {!online && <p role="status" className="ui-offline">No connection. This page shows your last update and catches up when you are back online.</p>}   {/* bug #1228 */}
        {pay && status === "placed" && pay.state !== "paid" && (
          <div className="ui-paybox">
            {(pay.state === "ready" || pay.state === "starting") && (
              <button type="button" className="ui-btn bar" disabled={pay.state === "starting"} onClick={pay.onPay}>
                <span className="mono">{PAY_METHODS.find((m) => m.id === pay.method)?.label} · {formatRupees(order.total_paise)}</span><span className="verb">{pay.state === "starting" ? "Starting…" : "Pay now ›"}</span>
              </button>
            )}
            {pay.state === "waiting" && (
              <>
                <p role="status" className="ui-wait">Waiting for your payment</p>
                {!placeholderGone && <p className="ui-meta">Test payment: no money moves.</p>}
                {devHelperOn(import.meta.env) && <button type="button" className="ui-btn ghost" onClick={pay.onSimulate}>Simulate payment (test)</button>}
                <button type="button" className="ui-btn ghost" onClick={pay.onCash}>Pay cash instead</button>
              </>
            )}
            {pay.state === "failed" && (
              <>
                <p><strong>Nothing was charged.</strong></p>
                <button type="button" className="ui-btn" onClick={pay.onPay}>Try again</button>
                <button type="button" className="ui-btn ghost" onClick={pay.onCash}>Pay cash</button>
              </>
            )}
            {pay.error && <p role="alert" className="ui-field-error">{pay.error}</p>}
          </div>
        )}
        <section className="ui-slip ui-slip-pad" aria-label={delivered ? "Order, delivered" : "Order"}>
          <TornTop />
          <div className="ui-slip-body">
            <div className="ui-slip-head"><span>{head}</span><span>{delivered || gone ? `${placed.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${clock12(placed)} · ` : ""}{`No. ${shortId(order.id)}`}</span></div>
            <div className="ui-slip-stamp"><span className={`ui-stamp ${STAMP[status] ?? "placed"}`}>{declined ? (declined.by === "admin" ? "Cancelled" : "Declined") : statusLabel(status)}</span></div>
            {pay && status === "placed" && (pay.state === "ready" || pay.state === "starting" || pay.state === "waiting") && <Countdown startedAt={pay.startedAt} />}
            {!cancelled && !delivered && view.kind === "time" && <><p className="display ui-eta-big">{view.min} min</p><p className={view.line === "On time" ? "ui-clock ui-eta-line" : "ui-clock ui-eta-line ui-eta-wait"} role="status">{view.line !== "On time" && <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor" /></svg>}{view.line}</p></>}
            {!cancelled && !delivered && view.kind === "working" && <p className="ui-clock ui-eta-by">Working out the time</p>}
            {gone && cancelledAt && <p className="ui-clock">Cancelled at <b>{clock12(new Date(cancelledAt))}</b></p>}
            {delivered && confirmedAt && <p className="ui-clock">At your door <b>{clock12(new Date(confirmedAt))}</b></p>}
            <div className="ui-slip-rule" />
            <div className="ui-slip-lines">
              {lines.map((l) => <div key={l.name}><span>{l.qty} × {l.name}</span><span>{formatRupees(l.paise).replace("₹", "")}</span></div>)}
              {(bill?.fees?.delivery_paise ?? 0) === 0 && <div><span>Delivery</span><span>Free</span></div>}
              <AdjustLines bill={bill} plain />
            </div>
            <div className="ui-slip-rule" />
            <div className="ui-slip-total"><b>{refund ? "Coming back to you" : declined || cancelled ? "Nothing to pay" : pay?.state === "paid" ? "Paid online" : pay ? "To pay online" : delivered && paidBy === "cash" ? "Cash paid" : delivered && paidBy === "upi_door" ? "Paid by UPI at the door" : delivered ? "Paid at the door" : "To pay at door"}</b><span>{declined || cancelled ? formatRupees(refund ? order.total_paise : 0) : formatRupees(order.total_paise)}</span></div>
          </div>
        </section>
        <div className="ui-after">
          {delivered && <RateCard orderId={order.id} hadRider={hadRider} />}   {/* story 1680: Food and Rider stars, saved on the tap */}
          {track && status === "out_for_delivery" && <RiderRow t={track} />}   {/* board T4: the row sits under the slip, above the timeline */}
          {!cancelled && !delivered && <Timeline rows={3} steps={steps.map((x) => (atDoor && x.status === "out_for_delivery" ? "Rider at your door" : STEP_WORDS[x.status] ?? x.label))} current={steps.findIndex((x) => x.state === "current")} label="Order progress"
            right={steps.map((x) => (x.state === "current" ? "Now" : x.state !== "todo" && times?.[x.status] ? clock12(new Date(times[x.status])) : null))} />}   {/* story 1324 (PL6, PL4): three rows; story 1675: none on a delivered order, the stamp says it */}
          {!delivered && !cancelled && address && <p className="mono ui-addr ph-no-capture">{address}</p>}
          {rider && !(track && status === "out_for_delivery") && (
            <div className="notice ui-ridercard" data-testid="rider-card">   {/* story 1657: one line, the name cut with dots, no button: the call is in the foot */}
              <strong>{riderShortName(rider.name)}</strong>{" "}<span>{atDoor ? "is at your door." : "is bringing your order."}</span>
            </div>
          )}
          {declined ? (
            <>
              <div role="status" className="ui-declined">
                <p><strong>{declined.by === "admin" ? "GoServe cancelled this order." : `${kitchenName || "The kitchen"} could not take this order.`}</strong></p>
                {(declined.by !== "admin" || declined.reason.trim()) && <p>“{declined.reason}”</p>}   {/* story 1792: GoServe's cancel with no words shows no empty quotes */}
                {refund && <><p>You paid {formatRupees(order.total_paise)} online.</p><p>It comes back in 5 to 7 days.</p></>}
                <p className="mono ui-declined-when">{declined.by === "admin" ? "Cancelled" : "Declined"} {clock12(new Date(declined.at))} · {Math.max(0, Math.round((Date.parse(declined.at) - placed.getTime()) / 60_000))} min after you ordered</p>
              </div>
              {!refund && <p className="ui-meta">{pay ? "Your money is not taken. If you paid online, it comes back in 5 to 7 days." : "Nothing was charged."}</p>}   {/* story #1261: a pay-at-door order never talks about paying online */}
            </>
          ) : null}
          {dropCode && (
            <section className="ui-dropcode" data-testid="delivery-code" data-cue-target="">   {/* story 1668: fills the empty room above the foot; the digits are real text */}
              <div><h2>Delivery code</h2><p>Tell it to the rider when the food is in your hands.</p></div>
              <span className="mono ui-dropcode-digits">{dropCode}</span>
            </section>
          )}
          {error && <p role="alert" className="ui-field-error">{error}</p>}
        </div>
      </div>
      {(status === "placed" || status === "accepted") && askCancel && <CancelSheet lines={lines} kitchenName={kitchenName || "the kitchen"} paidOnline={pay?.state === "paid"} onKeep={() => setAskCancel(false)} onYes={() => { setAskCancel(false); onCancel(); }} />}
      <div className="ui-bottom">   {/* story 1572: one button per line, full width, never side by side */}
        {(status === "placed" || status === "accepted") && <button type="button" className="ui-btn ghost big danger" disabled={cancelling} onClick={() => setAskCancel(true)}>Cancel order</button>}
        {riderPhone && <a href={`tel:${riderPhone}`} className="ui-btn ghost big" onClick={onCall}>Call the rider</a>}   {/* stories 1656, 1657: one call button by stage; the name is never in a button */}
        {!riderPhone && kitchenPhone && (status === "placed" || status === "accepted" || status === "preparing" || !!declined) && !delivered && !gone && <a href={`tel:${kitchenPhone}`} className="ui-btn ghost big">Call the kitchen</a>}
        {declined && <button type="button" className="ui-btn big" onClick={onMenu}>Order something else</button>}   {/* story 1458 (board T2b): the main button last, as on every end slip */}
        {(delivered || gone) && supportPhone && <a href={`tel:${supportPhone}`} className="ui-btn ghost big">Call support</a>}   {/* story 1658: a finished order has one door for help */}
        {(delivered || gone) && <a className="ui-btn big" href={formLink({ no: shortId(order.id), name: who?.name, phone: who?.phone })} target="_blank" rel="noopener noreferrer" onClick={() => formTapped()}>Share feedback</a>}   {/* story 2003: the owner's Google Form, opened outside the app */}
      </div>
    </>
  );
}
