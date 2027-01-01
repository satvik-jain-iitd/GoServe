// CR-0122, 0123: the rider's day in the order he needs it: the cash he holds, old cash that is due, the incentive, his stars, the deliveries, the past days. And Me: who he is, the kitchen, this phone.
import { useEffect, useState } from "react";
import { useBackCloses } from "../lib/back";
import { incentiveFor, type Rates } from "../lib/incentive";
import { deliveredAt, type Order } from "../lib/kitchen";
import { clock, no4, timeOf } from "../lib/kitchenDay";
import { formatRupees } from "../lib/money";
import { dayName, dayShort, olderDue, pastDays as listPastDays } from "../lib/pastDays";
import { cashInHand, handedOver, hoursOf, type KitchenCard, type RiderGateState } from "../lib/rider";
import { doorLines, mapsTo, phoneWords, readRiderSaid, type RiderSaid } from "../lib/riderDay";
import { getClient } from "../lib/supabase";
import { Skeleton } from "../ui";
import { Rider } from "../ui/icons";
import { Pair } from "../ui/Pair";
import { Quiet, Row, Sign, StaffFoot, StaffPage, StaffTop } from "../ui/Staff";
import { LeaveSheet } from "./KitchenToday";
import { RiderSaidPage, riderSaidLine } from "./Said";

const at = (o: Order) => timeOf(new Date(deliveredAt(o)));
const how = (p: string | null | undefined) => (p === "upi_door" ? "UPI" : p === "cash" ? "Cash" : p === "online" ? "Paid online" : "Collected");   // never guess cash: an empty paid_by is just Collected
const closing = (k: KitchenCard | null) => { const c = hoursOf(k)?.closes; return c ? ` · ${clock(c)} tak` : ""; };
const deliveries = (n: number) => `${n} ${n === 1 ? "delivery" : "deliveries"}`;

export function RiderToday({ gate, orders, today, kitchen, incentive, pastDays, onRetryPastDays, onOpen }: { gate: RiderGateState | null; orders: Order[]; today: Order[]; kitchen: KitchenCard | null; incentive: Rates | null; pastDays: number | "fail" | null; onRetryPastDays?: () => void; onOpen: (o: Order) => void }) {
  const cash = cashInHand(today), handed = handedOver(today), older = olderDue(orders, new Date(), hoursOf(kitchen)), inc = incentive?.on ? incentiveFor(today, incentive.log) : null;
  const [past, setPast] = useState<null | "list" | string>(null), [said, setSaid] = useState<RiderSaid | null>(null), [reading, setReading] = useState(false);
  useBackCloses(past !== null, () => setPast(null));
  useBackCloses(past !== null && past !== "list", () => setPast("list"));
  useEffect(() => { let on = true; if (gate) readRiderSaid(getClient()).then((s) => { if (on) setSaid(s); }, () => undefined); return () => { on = false; }; }, [!!gate]);   // eslint-disable-line react-hooks/exhaustive-deps
  const days = typeof pastDays === "number" ? listPastDays(orders, pastDays, new Date(), hoursOf(kitchen)) : [], day = past && past !== "list" ? days.find((d) => d.key === past) ?? null : null;
  const span = `The last ${typeof pastDays === "number" ? pastDays : 7} days`;
  if (reading && said) return <RiderSaidPage said={said} onBack={() => setReading(false)} />;
  if (day) return (   // the tally only: no customer's name, no address, nothing opens
    <>
      <StaffTop title={dayName(day.date)} sub={`${day.orders.length} delivered`} onBack={() => setPast("list")} />
      <StaffPage>
        <div className="ks-card cash" data-testid="past-cash"><h2>Cash</h2><p className="ks-sumbig">{formatRupees(day.cash)}</p>{(day.due > 0 || day.cash > 0) && <small>{day.due > 0 ? `Baaki ${formatRupees(day.due)} · kitchen me jama karein` : "Jama ho gaya"}</small>}</div>
        <h2 className="ks-group">Delivered</h2>
        <div className="ks-list">{day.orders.map((o) => <Row key={o.id} sign={o.paid_by === "upi_door" ? "qr" : "bill"} title={`No. ${no4(o.id)}`} sub={at(o)} amount={{ a: formatRupees(o.total_paise), under: how(o.paid_by) }} />)}</div>
      </StaffPage>
    </>
  );
  if (past) return (
    <>
      <StaffTop title="Pichhle din" sub={span} onBack={() => setPast(null)} />
      <StaffPage>
        {pastDays === "fail" ? <Quiet sign="retry" title="Could not load">Check your internet and try again.</Quiet>
          : pastDays === null ? <div className="ks-card"><Skeleton /></div>
          : days.length === 0 ? <Quiet sign="cal" title="No deliveries in these days">Each day with a delivery lands here with its cash.</Quiet>
          : <div className="ks-card days"><div className="ks-list">{days.map((d) => <Row key={d.key} bare title={dayName(d.date)} sub={deliveries(d.orders.length)} amount={{ a: formatRupees(d.cash), under: d.due > 0 ? `Baaki ${formatRupees(d.due)}` : "Jama ho gaya", due: d.due > 0 }} onClick={() => setPast(d.key)} />)}</div></div>}
      </StaffPage>
      {pastDays === "fail" && <StaffFoot><Pair parts={[{ icon: "retry", word: "Try again", kind: "main", onClick: onRetryPastDays }]} /></StaffFoot>}
    </>
  );
  return (
    <>
      <StaffTop title="Today" sub={today.length ? `${today.length} delivered` : "Nothing delivered yet"} />
      <StaffPage>
        <div className="ks-card cash" data-testid="cash"><h2>Cash aapke paas</h2><p className="ks-sumbig">{formatRupees(cash)}</p>{cash > 0 && <small>Aaj raat kitchen me jama karein{closing(kitchen)}</small>}</div>
        {older.paise > 0 && older.from && <div className="ks-news" style={{ margin: 0 }} data-testid="older-cash"><Sign name="bill" size={24} stroke={2} /><span className="w">Purana cash baaki<small>{dayShort(older.from)} ka · kitchen me jama karein</small></span><b>{formatRupees(older.paise)}</b></div>}
        {(inc && today.length > 0 || handed > 0 || (said && (said.rider !== null || today.length > 0))) && <div className="ks-list first">
          {inc && today.length > 0 && <Row sign="gift" title="Aaj ka incentive" sub={`${inc.count} delivery${inc.amounts.length === 1 ? ` × ${formatRupees(inc.amounts[0])}` : ""}${inc.count < today.length ? " incentive ke baad" : ""} · salary ke saath milega`} amount={{ a: formatRupees(inc.total_paise) }} />}
          {handed > 0 && <Row sign="check" title="Handed over" sub="The kitchen confirmed it" amount={{ a: formatRupees(handed) }} />}
          {said && (said.rider !== null || today.length > 0) && <Row sign="star" title="What customers said" sub={riderSaidLine(said)} onClick={() => setReading(true)} />}
        </div>}
        {today.length === 0 && <Quiet art={<Rider width={82} />} title="No deliveries yet">Your first one will show here.</Quiet>}
        {today.length > 0 && <><h2 className="ks-group">Delivered today</h2>
          <div className="ks-list">{today.map((o) => { const d = doorLines(o); return <Row one key={o.id} sign={o.paid_by === "upi_door" ? "qr" : "bill"} title={o.customer_name || "Customer"} sub={`${at(o)} · ${d.line || d.mark}`} amount={{ a: formatRupees(o.total_paise), under: how(o.paid_by) }} onClick={() => onOpen(o)} label={`Order ${no4(o.id)}, ${o.customer_name || "Customer"}, ${formatRupees(o.total_paise)}`} />; })}</div></>}
        {pastDays !== 0 && <div className="ks-list far"><Row sign="cal" title="Pichhle din" sub={span} onClick={() => setPast("list")} /></div>}
      </StaffPage>
    </>
  );
}

export function RiderMe({ gate, kitchen }: { gate: RiderGateState | null; kitchen: KitchenCard | null }) {
  const [leaving, setLeaving] = useState(false), name = gate?.name?.trim() || "Rider", way = mapsTo(kitchen);
  return (
    <>
      <StaffTop title="Me" sub="Rider" />
      <StaffPage>
        <div className="ks-card me"><i aria-hidden="true">{name.charAt(0).toUpperCase()}</i><div><h2>{name}</h2><p>{gate?.phone ? phoneWords(gate.phone) : "No number yet. The admin can add it."}</p></div></div>
        <div className="ks-list first">
          {way && <Row sign="nav" title="Kitchen ka raasta" sub="Opens Google Maps" href={way} away />}
          {kitchen?.phone && <Row sign="call" title="Kitchen ko call" href={`tel:${kitchen.phone}`} />}
          <Row sign="chat" title="Send feedback" sub="Tell us what does not work" onClick={() => window.dispatchEvent(new Event("gs-feedback"))} />
          {gate && <Row sign="out" title="Sign out" onClick={() => setLeaving(true)} />}
        </div>
      </StaffPage>
      {leaving && gate && <LeaveSheet what="New deliveries" email={null} onClose={() => setLeaving(false)} onLeave={gate.signOut} />}
    </>
  );
}
