// The rider app (CR-0115 to 0123): one delivery in hand, today's cash and stars, and Me. The delivery is a paper slip; the next step is always one bar above the tabs, at the same place, and only the thing to do now is filled.
import { useEffect, useRef, useState } from "react";
import { useBackCloses } from "../lib/back";
import type { DoorMethod } from "../lib/doorMethods";
import { riderMoneyDue, useCodeSwitch, usePickupCode, usePickupCodes } from "../lib/handoverCode";
import type { Rates } from "../lib/incentive";
import { deliveredAt, deliveredToday, riderActions, riderOrders, type Order, type RiderAction } from "../lib/kitchen";
import { no4, timeOf } from "../lib/kitchenDay";
import { formatRupees } from "../lib/money";
import { cashInHand, DOOR_ASK_M, DOOR_NEAR_M, firstName, hoursOf, type KitchenCard, type RiderGateState } from "../lib/rider";
import { doorLines, mapsTo, paidOnline, spoken, type RefuseCode } from "../lib/riderDay";
import { readSpots } from "../lib/adminCare";
import { distanceText, metres } from "../lib/riderMap";
import { getClient } from "../lib/supabase";
import { Tabs, Waiting } from "../ui";
import { Rider } from "../ui/icons";
import { Pair, type Part } from "../ui/Pair";
import { Dishes, Note, Paper, Quiet, Row, Sign, StaffFoot, StaffPage, StaffTop } from "../ui/Staff";
import { DoorCodeSheet } from "./DoorCodeSheet";
import { MoneySheet, NotDeliveredSheet, StillThere } from "./RiderSheets";
import { RiderMe, RiderToday } from "./RiderToday";

type Tab = "job" | "today" | "me";
type Props = {
  orders: Order[]; loading: boolean; error: string | null; busyId: string | null; arrived: Map<string, string>; coming?: string | null;   // coming: the order whose customer said "I am coming"; order id to when Arriving was sent
  onAct: (order: Order, action: RiderAction, method?: DoorMethod) => Promise<{ code: string; message: string } | null>;
  onRefuse: (order: Order, code: RefuseCode, note: string) => Promise<string | null>;
  methods: DoorMethod[] | null;   // the ways to collect that are on; null while the read is on its way, [] when it failed
  qrUrl: string | null | undefined;   // the QR the admin uploaded; null when none is set; undefined while the read is on its way
  onLoadMethods: () => void;
  gate: RiderGateState | null;   // null in the demo console: no online switch, no sign out
  kitchen: KitchenCard | null;   // the kitchen of the delivery in hand
  onAtDoor: (order: Order, metres: number | null) => void;   // he tapped "I am at the door" while the phone said far
  onChangePaid: (order: Order, method: DoorMethod) => Promise<string | null>;   // a wrong cash or UPI tap put right; the refusal code, or null when saved
  onMoneyDue?: (order: Order) => void;   // Money not collected is saved: Delivered with no way of paying
  onCodeDelivered?: (order: Order, method: DoorMethod) => void;   // the customer's right code delivered the order
  pastDays?: number | "fail" | null; onRetryPastDays?: () => void;
  supportPhone?: string | null; incentive?: Rates | null;
};
const TABS: { key: Tab; label: string; icon: Tab }[] = [{ key: "job", label: "Delivery", icon: "job" }, { key: "today", label: "Today", icon: "today" }, { key: "me", label: "Me", icon: "me" }];
const UNSURE = new Set(["network", "unknown"]);   // we do not know whether it was saved; any other answer has its own words
const PAID: Record<string, string> = { upi_door: "Paid by UPI", cash: "Cash collected", online: "Paid online" };
const CHANGE_NO: Record<string, string> = { handed_over: "Cash kitchen me jama ho chuka hai. Ab badalna ho to kitchen se kahein.", method_off: "Ye tareeka abhi band hai. Admin se poochhein." };
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const sign = (name: "nav" | "qr" | "door" | "off") => <Sign name={name} size={21} stroke={2} />;

export function RiderScreen({ orders, loading, error, busyId, arrived, coming = null, onAct, onRefuse, methods: methodsRead, qrUrl, onLoadMethods, gate, kitchen, onAtDoor, onChangePaid, onMoneyDue, onCodeDelivered, incentive = null, pastDays = null, onRetryPastDays, supportPhone = null }: Props) {
  const methods = qrUrl === undefined ? null : methodsRead;   // the screen names nothing until both answers are in
  const [tab, setTab] = useState<Tab>("job"), [failed, setFailed] = useState<{ id: string; line: string } | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null), [fromToday, setFromToday] = useState(false);   // the slip just delivered stays until Next delivery; a row of Today opens the same slip and goes back there
  const jobs = riderOrders(orders), done = doneId ? orders.find((o) => o.id === doneId) ?? null : null;
  const today = deliveredToday(orders, new Date(), hoursOf(kitchen)), cash = cashInHand(today);   // the day ends at the kitchen's closing time

  // An order GoServe cancelled stays as a slip until he taps OK (kept on this phone). Whether he has the food is known from where the order stood when this phone last saw it.
  const held = useRef(new Map<string, string>());
  for (const o of jobs) held.current.set(o.id, o.status);
  const [okIds, setOkIds] = useState<string[]>(() => { try { return JSON.parse(window.localStorage.getItem("gs-declined-ok") ?? "[]"); } catch { return []; } });
  const okGone = (id: string) => { const next = [...okIds, id]; setOkIds(next); try { window.localStorage.setItem("gs-declined-ok", JSON.stringify(next)); } catch { /* per-device only */ } };
  const gone = orders.find((o) => o.status === "cancelled" && o.cancelled_by === "admin" && o.rider_id && !okIds.includes(o.id) && Date.now() - Date.parse(o.updated_at) < 86_400_000);

  // A trip: every ready packet of one kitchen goes together. While its pickups run, or after one failed, the packets still at the kitchen stay on Pick up; never On the way with a packet left.
  const [tripIds, setTripIds] = useState<string[] | null>(null);
  const job = (tripIds ? jobs.find((o) => o.status === "ready" && tripIds.includes(o.id)) : undefined) ?? jobs[0] ?? null;
  const first = jobs.find((o) => o.status === "ready"), tripKeep = tripIds ?? (first ? jobs.filter((o) => o.status === "ready" && o.kitchen_id === first.kitchen_id).map((o) => o.id) : []);
  const tripCodes = usePickupCodes(tripKeep, tripKeep.length > 1), pickupCode = usePickupCode(job?.id ?? null, job?.status === "ready");
  useEffect(() => {   // code mode keeps the trip's packets on Pick up until the last is On the way; then the first door shows
    if (!tripCodes) return;
    if (!tripIds) setTripIds(tripKeep);
    else if (!tripIds.some((id) => jobs.find((o) => o.id === id)?.status === "ready")) setTripIds(null);
  });
  const [ticked, setTicked] = useState<Set<string>>(new Set()), [tripBusy, setTripBusy] = useState(false);
  const toggle = (id: string) => setTicked((cur) => { const next = new Set(cur); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const act = async (o: Order, a: RiderAction, word: string, method?: DoorMethod): Promise<boolean> => {
    setFailed(null);
    if (dropOn && method) { setDoor({ id: o.id, method, notice: false }); return false; }
    const no = await onAct(o, a, method);
    if (no?.code === "code_required" && method) { setDoor({ id: o.id, method, notice: true }); return false; }
    if (no) { setFailed({ id: o.id, line: UNSURE.has(no.code) ? `Could not save. Tap ${word} again.` : no.message }); return false; }
    if (a.kind === "status" && a.to === "delivered") { setCollectId(null); setFromToday(false); setDoneId(o.id); }
    return true;
  };
  const pickAll = async (trip: Order[]) => {   // each packet is its own save, in turn; the first one that fails stops the rest
    setTripBusy(true); setTripIds(trip.map((o) => o.id));
    let ok = true;
    for (const o of trip) { const up = riderActions(o.status)[0]; if (up && !(await act(o, up, "Picked up all"))) { ok = false; break; } }
    setTripBusy(false);
    if (ok) setTripIds(null);
  };

  // Money: how it was paid marks the order delivered. While the customer's code is on, the code does it.
  const [collectId, setCollectId] = useState<string | null>(null), [changeId, setChangeId] = useState<string | null>(null), [changeBusy, setChangeBusy] = useState(false), [changeErr, setChangeErr] = useState<string | null>(null);
  const [door, setDoor] = useState<{ id: string; method: DoorMethod; notice: boolean } | null>(null), [money, setMoney] = useState(false), [moneyCode, setMoneyCode] = useState<{ reason: string; note: string | null; notice: boolean } | null>(null);
  const [refusing, setRefusing] = useState<Order | null>(null), [brokenQr, setBrokenQr] = useState<string | null>(null), [picked, setPicked] = useState<DoorMethod>("cash");
  const dropOn = useCodeSwitch("drop_code_on", !!collectId, collectId ?? "");   // read when Collect opens; a switch turned on later is caught by the server's refusal
  const canChange = (o: Order) => (o.paid_by === "cash" || o.paid_by === "upi_door") && !o.cash_handed_at && !orders.some((x) => !!x.cash_handed_at && x.cash_handed_at >= deliveredAt(o));   // until the night's hand-over (the server's rule)
  const changing = changeId && done?.id === changeId ? done : null, collecting = changing ?? (collectId ? jobs.find((o) => o.id === collectId) ?? null : null), onPay = !!collecting && (!!changing || !done);
  const payBack = () => { setFailed(null); if (changing) setChangeId(null); else setCollectId(null); };
  useBackCloses(onPay, payBack);
  const closeDone = () => { setDoneId(null); setChangeErr(null); if (fromToday) { setFromToday(false); setTab("today"); } };
  useBackCloses(!!done && fromToday && !changing, closeDone);
  const change = async (o: Order, m: DoorMethod) => { setChangeBusy(true); const code = await onChangePaid(o, m); setChangeBusy(false); setChangeId(null); setChangeErr(code === null ? null : CHANGE_NO[code] ?? "Badal nahin paye. Network dekh kar phir try karein."); };

  // The door, one step at a time. Far from the pin: the distance and I am at the door. Near, or no pin, or no place from the phone: Arriving. After Arriving: Collect.
  // A3: where the last deliveries to this door really ended, once the admin said so. Without it the customer's own pin.
  const [spots, setSpots] = useState<Record<string, { lat: number; lng: number }>>({}), mineIds = jobs.map((o) => o.id).join();
  useEffect(() => { if (!mineIds) return; let on = true; void readSpots(getClient()).catch(() => ({})).then((x) => { if (on) setSpots(x); }); return () => { on = false; }; }, [mineIds]);
  const pinOf = (o: Order) => spots[o.id] ?? (typeof o.drop_lat === "number" && typeof o.drop_lng === "number" ? { lat: o.drop_lat, lng: o.drop_lng } : null);
  const [here, setHere] = useState<{ lat: number; lng: number } | "none" | null>(null), [doorTap, setDoorTap] = useState<string | null>(null), [doorAsk, setDoorAsk] = useState<{ job: Order; metres: number; text: string } | null>(null);
  const nearSeen = useRef<string | null>(null);   // once near, Arriving stays for that order: a jumpy place never takes it away
  const watchId = job && job.status === "out_for_delivery" && pinOf(job) && !arrived.has(job.id) ? job.id : null;
  useEffect(() => {
    if (!watchId) return;
    let watch: number | null = null, gone = false;
    const none = () => { if (!gone) setHere("none"); };   // a rider is never stuck on step 1
    if (!("geolocation" in navigator) || !navigator.permissions) { none(); return; }
    void navigator.permissions.query({ name: "geolocation" as PermissionName }).then((perm) => {
      if (gone) return;
      if (perm.state !== "granted") { none(); return; }   // this screen never makes the phone ask; that is Go online's (CR-0185)
      watch = navigator.geolocation.watchPosition((at) => { if (!gone) setHere({ lat: at.coords.latitude, lng: at.coords.longitude }); }, none, { enableHighAccuracy: true, maximumAge: 10_000 });
    }).catch(none);
    return () => { gone = true; if (watch !== null) navigator.geolocation.clearWatch(watch); };
  }, [watchId]);
  const doorOf = (o: Order) => {
    const pin = pinOf(o), at = here && here !== "none" ? here : null, away = pin && at ? metres(at.lat, at.lng, pin.lat, pin.lng) : null, text = pin && at ? distanceText(at.lat, at.lng, pin.lat, pin.lng) : null;
    if (away !== null && away <= DOOR_NEAR_M) nearSeen.current = o.id;
    return { step: arrived.has(o.id) ? 3 : !pin || here === "none" || doorTap === o.id || nearSeen.current === o.id ? 2 : 1, away, text };
  };
  const atDoor = (o: Order, away: number | null, text: string | null) => { if (away !== null && away > DOOR_ASK_M) return setDoorAsk({ job: o, metres: away, text: text ?? "far" }); setDoorTap(o.id); onAtDoor(o, away === null ? null : Math.round(away)); };

  const Tabbar = <Tabs current={tab} tabs={TABS} onPick={(t) => { if (t !== tab && fromToday) { setDoneId(null); setFromToday(false); setChangeId(null); } setTab(t); }} />;
  if (tab === "today") return <><RiderToday gate={gate} orders={orders} today={today} kitchen={kitchen} incentive={incentive} pastDays={pastDays} onRetryPastDays={onRetryPastDays} onOpen={(o) => { setChangeErr(null); setChangeId(null); setFromToday(true); setDoneId(o.id); setTab("job"); }} />{Tabbar}</>;
  if (tab === "me") return <><RiderMe gate={gate} kitchen={kitchen} />{Tabbar}</>;

  const state = gate ? { word: gate.online ? "Online" : "Offline", on: gate.online } : null, todayLine = today.length ? `${today.length} delivered today` : "Nothing delivered yet";
  const noPlace = gate?.noPlace && <div className="ks-card y" role="status"><h2>Location band hai</h2><p>Phone ki settings me is app ko location allow karein, tabhi customer ko aap dikhenge.</p></div>;
  const lineOf = (o: Order) => (failed?.id === o.id ? failed.line : null);
  const loose = error && !failed ? <p role="alert" className="ui-field-error">{error}</p> : null;   // a list that did not load
  const kitchenWays: Part[] = [...(kitchen?.phone ? [{ icon: "call" as const, word: "Kitchen ko call", href: `tel:${kitchen.phone}` }] : []), ...(mapsTo(kitchen) ? [{ mark: sign("nav"), word: "Kitchen ka raasta", href: mapsTo(kitchen)!, away: true }] : [])];
  const kitchenLinks = kitchenWays.length > 0 && <div className="ks-links">{kitchenWays.map((w) => <a key={w.word} href={w.href} {...(w.away ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{w.word}</a>)}</div>;
  const who = (o: Order, size: "lg" | "md" | "sm") => { const d = doorLines(o), H = size === "lg" ? "h2" : "h3"; return <div className={`ks-who ${size}`}><H>{d.mark}</H>{size === "sm" ? d.line && <small>{d.line}</small> : <>{d.line && <p>{d.line}</p>}<small>{o.customer_name || "The customer"}</small></>}</div>; };
  const sum = (word: string, o: Order) => <div className="ks-sum"><span>{word}</span><b>{formatRupees(o.total_paise)}</b></div>;
  const collectWord = (o: Order) => (paidOnline(o) ? "Paid online" : "To collect at door");
  const head = (o: Order, right?: string | null) => <div className="ks-line"><span>No. {no4(o.id)}</span>{right && <b>{right}</b>}</div>;

  const view = () => {
    if (loading && orders.length === 0) return <><StaffTop title="Delivery" sub="Loading…" state={state} /><Waiting /></>;
    if (gone && !onPay && !done) return (
      <>
        <StaffTop title="Delivery" sub={state?.word} />
        <StaffPage><Paper label={`Order ${no4(gone.id)}, cancelled`}>{head(gone)}<div className="ks-stamp"><span className="ui-stamp small cancelled">Cancelled</span></div><Dishes items={gone.items} />
          <Note bad>{held.current.get(gone.id) === "ready" ? "GoServe cancelled this order. Leave the food at the kitchen." : "GoServe cancelled this order. Take the food back to the kitchen."}</Note></Paper></StaffPage>
        <StaffFoot><Pair parts={[{ icon: "check", word: "OK", kind: "main", onClick: () => okGone(gone.id) }]} /></StaffFoot>
      </>
    );
    if (collecting && onPay) {
      const deliver = changing ? undefined : riderActions(collecting.status).find((a) => a.kind === "status" && a.to === "delivered"), busy = changing ? changeBusy : busyId === collecting.id;
      const pick = (m: DoorMethod, word: string) => { setPicked(m); if (changing) void change(changing, m); else if (deliver) void act(collecting, deliver, word, m); };
      const qr = qrUrl && brokenQr !== qrUrl ? qrUrl : null, unread = methods !== null && methods.length === 0, upiOn = methods?.includes("upi_door") ?? false, upi = upiOn && qr !== null;   // a picture that will not load counts as no QR; no QR: no UPI button
      const cashPart: Part = { icon: "cash", word: "Took cash", busy: busy && picked === "cash", onClick: () => pick("cash", "Took cash") };
      const parts: Part[] = unread ? [...(changing ? [] : [cashPart]), { icon: "retry", word: "Try again", kind: "main", onClick: onLoadMethods }]
        : [...(methods?.includes("cash") ? [cashPart] : []), ...(upi ? [{ mark: sign("qr"), word: "Paid by UPI", busy: busy && picked === "upi_door", onClick: () => pick("upi_door", "Paid by UPI") } as Part] : [])];
      return (
        <>
          <StaffTop title="Collect" sub={`${collecting.customer_name || "The customer"} · No. ${no4(collecting.id)}`} onBack={payBack} />
          <StaffPage>
            <Paper label={`Collect ${no4(collecting.id)}`}>
              <div className="ks-line"><span>To collect</span></div><p className="ks-sumbig" data-testid="collect-total">{formatRupees(collecting.total_paise)}</p>
              {methods === null && <p className="ks-plain" role="status">Checking how this customer can pay…</p>}
              {unread && <Note>We could not check how to collect. Try again, or take cash.</Note>}
              {upi && <><img className="ks-qr" src={qr!} width={208} height={208} alt="UPI QR to scan" onError={() => setBrokenQr(qrUrl ?? null)} /><p className="ks-cap">Pehle paisa, phir button.</p></>}
              {upiOn && qr === null && <Note>UPI at the door has no QR yet. Take cash, or ask the admin to upload the QR.</Note>}
            </Paper>
            {deliver && <div className="ks-links"><button type="button" onClick={() => setMoney(true)}>Money not collected?</button></div>}
          </StaffPage>
          {parts.length > 0 && <StaffFoot text={lineOf(collecting)} loud><Pair parts={parts} /></StaffFoot>}
          {money && deliver && <MoneySheet order={collecting} needCode={dropOn} onCode={(reason, note, notice) => { setMoney(false); setMoneyCode({ reason, note, notice }); }} onClose={() => setMoney(false)} onDone={() => { onMoneyDue?.(collecting); setMoney(false); setCollectId(null); setDoneId(collecting.id); }} />}
          {moneyCode && deliver && <DoorCodeSheet orderId={collecting.id} no={no4(collecting.id)} name={collecting.customer_name || "The customer"} notice={moneyCode.notice} supportPhone={supportPhone} onClose={() => setMoneyCode(null)} verify={(code) => riderMoneyDue(collecting.id, code, moneyCode.reason, moneyCode.note)}
            onDelivered={() => { onMoneyDue?.(collecting); setMoneyCode(null); setCollectId(null); setDoneId(collecting.id); }} />}
          {door && door.id === collecting.id && <DoorCodeSheet orderId={collecting.id} no={no4(collecting.id)} name={collecting.customer_name || "The customer"} method={door.method} notice={door.notice} supportPhone={supportPhone} onClose={() => setDoor(null)}
            onDelivered={() => { onCodeDelivered?.(collecting, door.method); setDoor(null); setCollectId(null); setDoneId(collecting.id); }} />}
        </>
      );
    }
    if (done) return (
      <>
        <StaffTop title="Delivered" sub={`No. ${no4(done.id)}`} onBack={fromToday ? closeDone : undefined} />
        <StaffPage>
          <Paper label={`Order ${no4(done.id)}`}>
            <div className="ks-line"><span>{done.customer_name || "Customer"}</span></div><div className="ks-given"><span className="ui-stamp delivered">Delivered</span></div><p className="ks-clock">At the door <b>{timeOf(new Date(deliveredAt(done)))}</b></p>
            {sum(PAID[done.paid_by ?? ""] ?? (done.money_due_reason ? "Not collected" : "Collected"), done)}
            {canChange(done) && <button type="button" className="ks-change" onClick={() => { setChangeErr(null); setChangeId(done.id); onLoadMethods(); }}>Change</button>}
          </Paper>
          {changeErr && <p role="alert" className="ui-field-error">{changeErr}</p>}
          <Row sign="bill" title={`Cash aapke paas ${formatRupees(cash)}`} sub={cash > 0 ? "Aaj raat kitchen me jama karein" : undefined} onClick={() => { setDoneId(null); setFromToday(false); setTab("today"); }} />
        </StaffPage>
        <StaffFoot text={!job && !fromToday ? "Koi order nahin · kitchen par lautein" : null}><Pair parts={[job && !fromToday ? { icon: "next", word: "Next delivery", kind: "main", onClick: closeDone } : { icon: "check", word: "Done", kind: "main", onClick: closeDone }]} /></StaffFoot>
      </>
    );
    if (job?.status === "ready") {
      const codes = tripCodes && tripKeep.length > 1 ? tripCodes : null, trip = codes ? tripKeep.map((id) => orders.find((o) => o.id === id)).filter((o): o is Order => !!o) : jobs.filter((o) => o.status === "ready" && o.kitchen_id === job.kitchen_id);
      if (trip.length > 1) {
        const doors = new Set(trip.map((o) => o.address ?? o.id)).size, left = trip.filter((o) => !ticked.has(o.id)).length;
        return (
          <>
            <StaffTop title="Pick up" sub={`${many(trip.length, "packet")}, ${many(doors, "door")}`} />
            <StaffPage>
              {loose}
              {trip.map((o) => (
                <Paper key={o.id} label={`Pick up ${no4(o.id)}`}>
                  {head(o, paidOnline(o) ? "Paid online" : formatRupees(o.total_paise))}<Dishes items={o.items} />
                  {codes ? (o.status !== "ready" ? <div className="ks-tick on"><i aria-hidden="true"><Sign name="check" size={20} stroke={3} /></i>In the bag</div> : codes.complete && codes.codes[o.id] && <div className="ks-digits two"><span>Code for the kitchen</span><b data-testid={`trip-code-${no4(o.id)}`}>{spoken(codes.codes[o.id])}</b></div>)
                    : <button type="button" role="checkbox" aria-checked={ticked.has(o.id)} aria-label={`${no4(o.id)} in the bag`} className={ticked.has(o.id) ? "ks-tick on" : "ks-tick"} onClick={() => toggle(o.id)}><i aria-hidden="true"><Sign name="check" size={20} stroke={3} /></i>In the bag</button>}
                  {who(o, "sm")}
                </Paper>
              ))}
              {!codes && kitchenLinks}
            </StaffPage>
            {codes ? <StaffFoot text={codes.failed ? "We could not read the codes. Check your internet." : null} loud>{kitchenWays.length > 0 && <Pair parts={kitchenWays} />}</StaffFoot>
              : <StaffFoot text={lineOf(trip.find((o) => lineOf(o)) ?? job) ?? (left > 0 ? `${left} packet baaki · thaile me rakh kar tick karein` : null)} loud={!!failed}><Pair parts={[{ icon: "check", word: "Picked up all", kind: left > 0 ? "asleep" : "main", off: left > 0, busy: tripBusy, onClick: () => void pickAll(trip) }]} /></StaffFoot>}
          </>
        );
      }
      const more = jobs.length - 1;
      return (
        <>
          <StaffTop title="Pick up" sub={more > 0 ? `1 packet is ready, ${more} more waiting` : "1 packet is ready"} />
          <StaffPage>
            {loose}
            <Paper label={`Pick up ${no4(job.id)}`}>
              {head(job, "Ready")}<Dishes items={job.items} />
              {pickupCode && <div className="ks-digits" data-testid="pickup-code"><span>Tell this code to the kitchen</span><b>{spoken(pickupCode)}</b></div>}
              <div className="ks-cut">{who(job, "md")}</div>{sum(collectWord(job), job)}
            </Paper>
            {!pickupCode && kitchenLinks}
          </StaffPage>
          {pickupCode ? <StaffFoot text="The order goes On the way by itself.">{kitchenWays.length > 0 && <Pair parts={kitchenWays} />}</StaffFoot>
            : <StaffFoot text={lineOf(job)} loud><Pair parts={[{ icon: "check", word: "Picked up", say: `Pick up ${no4(job.id)}`, kind: "main", busy: busyId === job.id, onClick: () => void act(job, riderActions(job.status)[0], "Picked up") }]} /></StaffFoot>}
        </>
      );
    }
    if (job) {   // on the way
      const [arriving, deliver] = riderActions(job.status), d = doorOf(job), told = arrived.get(job.id), her = firstName(job.customer_name), way = mapsTo(pinOf(job)), bag = jobs.filter((o) => o !== job && o.status === "out_for_delivery").length, busy = busyId === job.id, me = (gate?.name ?? "").trim().split(/\s+/)[0];
      const ways: Part[] = [...(job.customer_phone ? [{ icon: "call" as const, word: "Call", href: `tel:${job.customer_phone}` }] : []), ...(way ? [{ mark: sign("nav"), word: "Navigate", href: way, away: true, kind: d.step === 1 ? "main" as const : undefined }] : [])];
      const free = paidOnline(job), last = free ? "Delivered" : "Collect";
      const foot: Part[] = d.step === 1 ? [{ mark: sign("door"), word: "I am at the door", onClick: () => atDoor(job, d.away, d.text) }]
        : d.step === 2 ? [{ icon: "send", word: `Arriving · tell ${her}`, say: `Arriving ${no4(job.id)}`, kind: "main", busy, onClick: () => void act(job, arriving, "Arriving") }]
        : [...(supportPhone ? [{ icon: "call" as const, word: "Call support", href: `tel:${supportPhone}` }] : []), { icon: free ? "check" : "cash", word: last, kind: "main", busy, onClick: () => { if (free) void act(job, deliver, "Delivered"); else { setFailed(null); setCollectId(job.id); onLoadMethods(); } } }];
      return (
        <>
          <StaffTop title={d.step === 3 ? "At the door" : "On the way"} sub={d.step === 3 && coming === job.id ? `${job.customer_name ? her : "The customer"} is coming. Wait here.` : d.step === 3 && told ? `${job.customer_name ? her : "The customer"} was told at ${timeOf(new Date(told))}` : bag > 0 ? `${bag} more ${bag === 1 ? "packet" : "packets"} in the bag` : "1 packet in the bag"} />
          <StaffPage>
            {noPlace}{loose}
            <Paper label={`Order ${no4(job.id)}`}>
              {head(job, d.step === 3 ? null : d.text)}{who(job, "lg")}
              {job.instructions?.trim() && <Note>{job.instructions.trim()}</Note>}
              {ways.length > 0 && <Pair parts={ways} />}
              {sum(collectWord(job), job)}
            </Paper>
            {d.step === 3 && <section className="ks-card say" aria-label="Say at the door"><small>Say at the door</small><p>{`Namaste sir, main ${me ? `${me}, ` : ""}GoServe kitchen team se. Thank you for ordering.`}</p></section>}
            <div className="ks-links"><button type="button" disabled={busy} onClick={() => setRefusing(job)}>Could not deliver?</button>{supportPhone && d.step !== 3 && <a href={`tel:${supportPhone}`}>Call GoServe</a>}</div>
          </StaffPage>
          <StaffFoot text={lineOf(job)} loud><Pair parts={foot} /></StaffFoot>
          {doorAsk && <StillThere order={doorAsk.job} away={doorAsk.text} onClose={() => setDoorAsk(null)} onYes={() => { setDoorTap(doorAsk.job.id); onAtDoor(doorAsk.job, Math.round(doorAsk.metres)); setDoorAsk(null); }} />}
          {refusing && <NotDeliveredSheet order={refusing} onSend={(code, note) => onRefuse(refusing, code, note)} onClose={() => setRefusing(null)} />}
        </>
      );
    }
    const off = gate && !gate.online;
    return (
      <>
        <StaffTop title="Delivery" sub={todayLine} state={state} />
        <StaffPage>{noPlace}{loose}<Quiet art={<Rider width={82} />} title={off ? "You are offline" : "Waiting for a delivery"}>{off ? "While online, this phone shares your location." : "No deliveries yet. Keep this page open."}</Quiet></StaffPage>
        {gate && <StaffFoot text={gate.error} loud><Pair parts={[off ? { icon: "check", word: "Go online", kind: "main", busy: gate.flipping, onClick: () => void gate.flip() } : { mark: sign("off"), word: "Go offline", busy: gate.flipping, onClick: () => void gate.flip() }]} /></StaffFoot>}
      </>
    );
  };
  return <>{view()}{Tabbar}</>;
}
