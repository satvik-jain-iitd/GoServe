// CR-0111: Today, in the order of use: Open, Busy or Closed; what the day asks for (the photo, the riders' cash, what customers said); the dishes with a switch each; this phone last.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { listDishes, setDish, type DishRow, type RiderListRow } from "../lib/admin";
import { countedLine, dayAhead, leftRows, platesLine, potNow, readKitchenAi, type KitchenAi } from "../lib/aiKitchen";
import { useBackCloses } from "../lib/back";
import { cashByRider, isCash, type Order } from "../lib/kitchen";
import { beforeOpening, clock, dayState, readSaid, riderCalled, takeCash, type KitchenState, type Said } from "../lib/kitchenDay";
import { photoUrl } from "../lib/kitchenPage";
import { formatRupees } from "../lib/money";
import { newId } from "../lib/newId";
import { smallPhoto } from "../lib/orderEnd";
import { getClient } from "../lib/supabase";
import { useSheetFit } from "../ui";
import { Pair } from "../ui/Pair";
import { Row, StaffPage, Three } from "../ui/Staff";
import type { KitchenGateState } from "./KitchenGate";
import { KitchenLeft, leftWords } from "./KitchenLeft";
import { readBuy, shoppingLine, shoppingOf, type BuyRead } from "../lib/shopping";
import { canHear } from "../lib/voice";
import { VoiceSheet } from "./KitchenAsleep";
import { ShoppingPage } from "./KitchenShopping";
import { KitchenSaid, saidLine } from "./Said";

type Photo = { object: string; state: "waiting" | "used" | "refused" } | null;
type Cash = { rider: string; name: string; orders: Order[]; paise: number };
const PHOTO_WORDS = { none: "Take it once. It opens the menu.", waiting: "Sent. The admin looks at it.", used: "On the menu now", refused: "The admin asks for another one.", sending: "Sending…", failed: "It did not go. Tap to try again." };

export function KitchenToday({ gate, orders, done, riders, now, top, onCashTaken }: { top?: ReactNode; gate: KitchenGateState; orders: Order[]; done: Order[]; riders: RiderListRow[]; now: number; onCashTaken: (ids: string[]) => void }) {
  const k = gate.kitchenId, day = dayState({ open: gate.open === true, busyUntil: gate.busyUntil, opensAt: gate.opensAt, closesAt: gate.closesAt, outside: gate.outside }, now);
  const [photo, setPhoto] = useState<Photo>(null), [photoState, setPhotoState] = useState<"none" | "sending" | "failed">("none"), file = useRef<HTMLInputElement>(null);
  const [said, setSaid] = useState<Said | null>(null), [reading, setReading] = useState(false);
  const [dishes, setDishes] = useState<DishRow[] | null>(null), [error, setError] = useState<string | null>(null), [cash, setCash] = useState<Cash | null>(null), [leaving, setLeaving] = useState(false);
  const load = useCallback(async () => { try { setDishes(await listDishes(getClient(), k)); } catch { setError("Could not load the dishes. Check your internet."); } }, [k]);
  useEffect(() => {
    let on = true; const c = getClient();
    void load();
    void c.rpc("kitchen_photo_today_v1", { p_kitchen: k }).then(({ data }) => { if (on && data) setPhoto(data as Photo); }, () => undefined);
    readSaid(c, k).then((s) => { if (on) setSaid(s); }, () => undefined);
    return () => { on = false; };
  }, [k, load]);
  // CR-0139: one yellow row at the top, by the hour. Read again with each finished order and every quarter of an hour; without an answer nothing of it shows.
  const [ai, setAi] = useState<KitchenAi | null>(null), [counting, setCounting] = useState(false), quarter = Math.floor(now / 900_000);
  const readAi = useCallback(async () => { const a = await readKitchenAi(getClient(), k); if (a) setAi(a); }, [k]);
  useEffect(() => { void readAi().catch(() => undefined); }, [readAi, done.length, quarter, day.state]);
  const ahead = useMemo(() => (ai ? dayAhead(ai, k, Object.fromEntries((dishes ?? []).map((d) => [d.id, d.name]))) : null), [ai, k, dishes]);
  const before = day.state === "closed" && gate.outside && beforeOpening(gate.opensAt, now), countable = !!ai && !!dishes?.length && day.state === "closed" && !before, pots = countable ? leftRows(ai!, dishes!) : [];
  const pot = ahead && day.state !== "closed" ? potNow(ahead, now, new Set((dishes ?? []).filter((d) => d.available === false).map((d) => d.id))) : null;
  // CR-0191: the shopping list, and what is typed in for it; without an answer nothing of it shows. CR-0147: asking by voice comes with our installed app.
  const [buy, setBuy] = useState<BuyRead | null>(null), [shopping, setShopping] = useState(false), [hears, setHears] = useState(false), [asking, setAsking] = useState(false);
  const readShop = useCallback(async () => { const b = await readBuy(getClient(), k).catch(() => null); if (b) setBuy(b); }, [k]);
  useEffect(() => { void readShop(); }, [readShop, quarter]);
  useEffect(() => { let on = true; void canHear().then((x) => { if (on) setHears(x); }, () => undefined); return () => { on = false; }; }, []);
  const line = ahead && day.state === "open" && gate.closesAt ? `Till ${clock(gate.closesAt)}. Busiest from ${ahead.busiest}.` : day.line;
  const send = async (f: File | undefined) => {
    if (!f) return;
    setPhotoState("sending");
    try {
      const c = getClient(), object = `${k}/${newId()}.jpg`;
      const up = await c.storage.from("day-photos").upload(object, await smallPhoto(f), { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const { data, error: no } = await c.rpc("kitchen_photo_add_v1", { p_kitchen: k, p_object: object });
      if (no || !(data as { ok?: boolean } | null)?.ok) throw no ?? new Error("photo");
      setPhoto({ object, state: "waiting" }); setPhotoState("none");
    } catch { setPhotoState("failed"); }
  };
  const flip = async (d: DishRow) => {
    const to = d.available === false;
    setError(null); setDishes((l) => l && l.map((x) => (x.id === d.id ? { ...x, available: to, ran_out_at: to ? null : new Date().toISOString() } : x)));   // off by the kitchen: back tomorrow (the database's rule). The switch answers the finger; a no puts it back
    const failed = await setDish(getClient(), d.id, { available: to });
    if (failed) { setDishes((l) => l && l.map((x) => (x.id === d.id ? d : x))); setError(`Could not change ${d.name}. Try again.`); }
  };
  const held: Cash[] = cashByRider(done, orders).filter((r) => r.inHand + r.older > 0).map((r) => {
    const own = orders.filter((o) => o.rider_id === r.rider_id && o.status === "delivered" && isCash(o) && !o.cash_handed_at);
    return { rider: r.rider_id, name: riderCalled(riders, r.rider_id).replace(/^The /, "the "), orders: own, paise: own.reduce((n, o) => n + o.total_paise, 0) };
  });
  const on = dishes?.filter((d) => d.available !== false).length ?? 0;
  return (
    <>
      <StaffPage>
        {top}
        <div className="ks-card"><h2>{day.title}</h2><p role="status">{line}</p>
          <Three<KitchenState> now={day.state} label="The kitchen is" busy={gate.changing} parts={[["open", "Open"], ["busy", "Busy"], ["closed", "Closed"]]} onPick={(s) => void gate.setState(s)} /></div>
        <div className="ks-list">
          {before && ahead && <Row sign="bell" tone="y" title={`About ${ahead.orders} ${ahead.orders === 1 ? "order" : "orders"} today`} sub={`Busiest from ${ahead.busiest}`} />}
          {pot && <Row sign="flame" tone="y" title={`Start ${pot.dishName} now`} sub={`${pot.portions} ${pot.portions === 1 ? "plate" : "plates"}${pot.forHours ? ` for ${pot.forHours}` : ""}`} />}
          {countable && (ai!.counts.length > 0 ? <Row sign="bowl" tone="g" title={leftWords(ai!.counts)} sub={countedLine(ai!.counts)} onClick={() => setCounting(true)} /> : <Row sign="bowl" tone="y" title="Count what is left" sub="Not counted yet" onClick={() => setCounting(true)} />)}
          {buy && <Row sign="bag" title="Tomorrow's shopping" sub={shoppingLine(shoppingOf(buy, k))} onClick={() => setShopping(true)} />}
          {hears && ahead && <Row sign="mic" title="Ask by voice" sub="Agla batch? Kitna baaki?" onClick={() => setAsking(true)} />}
          <Row sign="cam" image={photo ? photoUrl(photo.object) : null} title="Photo of today's food" sub={PHOTO_WORDS[photoState !== "none" ? photoState : photo?.state ?? "none"]} onClick={() => { if (photoState !== "sending") file.current?.click(); }} />
          {held.map((c) => <Row key={c.rider} sign="bill" title={`Cash from ${c.name}`} sub={`${formatRupees(c.paise)} to hand over`} onClick={() => setCash(c)} />)}
          {said && <Row sign="star" title="What customers said" sub={saidLine(said)} onClick={() => setReading(true)} />}
        </div>
        <input ref={file} hidden type="file" accept="image/*" capture="environment" aria-label="Photo of today's food" onChange={(e) => { void send(e.target.files?.[0]); e.target.value = ""; }} />
        <h2 className="ks-group">On the menu{dishes && <span>{`${on} of ${dishes.length}`}</span>}</h2>
        {error && <p role="alert" className="ui-field-error">{error}</p>}
        <div className="ks-list">{dishes?.map((d) => (
          <Row key={d.id} sign="flame" image={d.image_url} out={d.available === false} title={d.name} sub={d.available === false ? (d.ran_out_at ? "Sold out today. Back tomorrow." : "Not on the menu.") : before && ahead ? platesLine(ahead, d.id) ?? undefined : undefined}
            right={<input className="ui-switch" type="checkbox" role="switch" aria-label={d.name} checked={d.available !== false} onChange={() => void flip(d)} />} />
        ))}</div>
        <h2 className="ks-group">This phone</h2>
        <div className="ks-list">
          <Row sign="people" title="Signed in" sub={gate.email ?? "This Google account"} onClick={() => setLeaving(true)} />
          <Row sign="chat" title="Send feedback" sub="Tell us what does not work" onClick={() => window.dispatchEvent(new Event("gs-feedback"))} />
        </div>
      </StaffPage>
      {shopping && buy && <ShoppingPage kitchen={k} a={buy} reload={readShop} onClose={() => setShopping(false)} />}
      {asking && ahead && <VoiceSheet kitchen={k} menu={(dishes ?? []).map((d) => ({ dishId: d.id, name: d.name }))} pots={ahead.pots} cooked={ai?.sold ?? {}} onClose={() => setAsking(false)} />}
      {counting && ai && <KitchenLeft kitchen={k} day={ai.day} first={pots} menu={dishes ?? []} onClose={() => setCounting(false)} onSaved={readAi} />}
      {reading && said && <KitchenSaid said={said} now={now} onBack={() => setReading(false)} />}
      {cash && <CashSheet cash={cash} onClose={() => setCash(null)} onTake={async () => { const failed = await takeCash(getClient(), cash.rider, cash.orders.map((o) => o.id), cash.paise); if (!failed) { onCashTaken(cash.orders.map((o) => o.id)); setCash(null); } return failed; }} />}
      {leaving && <LeaveSheet what="New orders" email={gate.email} onClose={() => setLeaving(false)} onLeave={gate.signOut} />}
    </>
  );
}

function useAsk(onClose: () => void) {
  const fit = useSheetFit(), safe = useRef<HTMLButtonElement>(null);
  useBackCloses(true, onClose);
  useEffect(() => { safe.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return { fit, safe };
}
function CashSheet({ cash, onTake, onClose }: { cash: Cash; onTake: () => Promise<string | null>; onClose: () => void }) {
  const { fit, safe } = useAsk(onClose), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  return (
    <div ref={fit} className="ui-sheet-back" onClick={() => { if (!busy) onClose(); }}>
      <section className="ui-sheet ks-sheet" role="dialog" aria-modal="true" aria-label={`Cash from ${cash.name}`} onClick={(e) => e.stopPropagation()}>
        <div className="ks-over"><span>Cash from {cash.name}</span><span>{cash.orders.length} {cash.orders.length === 1 ? "order" : "orders"}</span></div>
        <p className="ks-big">{formatRupees(cash.paise)}</p>
        <p className="ks-msg" style={{ marginTop: 0 }}>Count it first. After this it cannot be changed.</p>
        {error && <p role="alert" className="ui-field-error">{error}</p>}
        <Pair parts={[{ icon: "later", word: "Not now", ref: safe, onClick: onClose }, { icon: "check", word: "I have it", kind: "main", busy, onClick: () => { setBusy(true); setError(null); void onTake().then((e) => { setBusy(false); setError(e); }); } }]} />
      </section>
    </div>
  );
}
export function LeaveSheet({ email, what, onLeave, onClose }: { what: string; email: string | null; onLeave: () => void; onClose: () => void }) {
  const { fit, safe } = useAsk(onClose);
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section className="ui-sheet ui-ask-sheet page" role="dialog" aria-modal="true" aria-label="Sign out of this phone?" onClick={(e) => e.stopPropagation()}>
        <h2>Sign out of this phone?</h2>
        <p>{email ? `${email}. ` : ""}{what} will not ring on this phone any more.</p>
        <Pair parts={[{ icon: "stay", word: "Stay", say: "Stay signed in", ref: safe, onClick: onClose }, { icon: "out", word: "Sign out", kind: "main", onClick: onLeave }]} />
      </section>
    </div>
  );
}
