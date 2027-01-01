// CR-0145, CR-0146: riders by the hour, the pin that looks wrong, and who decides: nine choices in plain words, how a model beside the rule did, and the owner's yes.
import { useCallback, useEffect, useState } from "react";
import type { KitchenRow, RiderListRow } from "../lib/admin";
import { answerPin, hoursRound, needTitle, onlineWords, readRidersAi, riderHours, shortHour, type RidersAi, type WrongPin } from "../lib/adminCare";
import { first, showNumber } from "../lib/adminDay";
import { getClient } from "../lib/supabase";
import { DECIDES, modeWords, readSeats, seatView, setSeat, type Seats } from "../lib/whoDecides";
import type { DecisionKind } from "../brain/diary";
import { Waiting } from "../ui";
import { AskSheet, By, Inner, Lead } from "../ui/Admin";
import { Rider } from "../ui/icons";
import { Row } from "../ui/Staff";
import { CardMap } from "./AdminMissed";
import { RIDER } from "./AdminOrders";
import type { Go } from "./AdminScreen";

const HOUR = 3_600_000;
/** The hours ahead; null while nothing is known or the server has no AI part. Read when the page opens and with each new hour. */
export function useRiderHours(kitchens: KitchenRow[], now: number) {
  const [ai, setAi] = useState<RidersAi | null>(null), hour = Math.floor(now / HOUR);
  useEffect(() => { let on = true; void readRidersAi(getClient()).catch(() => null).then((x) => { if (on) setAi(x); }); return () => { on = false; }; }, [hour]);
  return ai ? { day: ai.day, hours: riderHours(ai, kitchens, now) } : null;
}
export function RidersPage({ kitchens, riders, now, onBack }: { kitchens: KitchenRow[]; riders: RiderListRow[]; now: number; onBack: () => void }) {
  const r = useRiderHours(kitchens, now), online = riders.filter((x) => x.online).length, at = r && shortHour(r.hours, online), can = riders.filter((x) => !x.online && x.phone && x.name?.trim());
  const day = r ? new Date(`${r.day}T12:00:00+05:30`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) : "", evening = at ? new Date(at.from + 330 * 60_000).getUTCHours() >= 17 : false, start = at?.words.replace(/ to .*?( am| pm)?$/, "$1").trim() ?? "";
  if (!r) return <Inner title="Riders by hour" sub="Today" onBack={onBack}><Waiting /></Inner>;
  return (
    <Inner title="Riders by hour" sub={`${evening ? "Tonight" : "Today"}, ${day}`} onBack={onBack}>
      {at ? <div className="ks-card"><h2>{needTitle(at)}</h2><p>{`${onlineWords(online)}. Call ${at.need - online} more${at.from > now ? ` before ${start}` : " now"}.`}</p></div> : <Lead title="Enough riders for today">{`${onlineWords(online)} now.`}</Lead>}
      {r.hours.length > 0 && <div className="ks-list">{(at ? hoursRound(r.hours, at) : r.hours.slice(0, 5)).map((h) => <div key={h.from} className={online < h.need ? "as-hour y" : "as-hour"}><b>{h.words}</b><span className="r" role="img" aria-label={`${h.need} needed, ${online} online`}>{Array.from({ length: Math.min(h.need, 6) }, (_, i) => <i key={i} className={i < online ? undefined : "no"}><Rider width={32} /></i>)}</span><small>{online < h.need ? `${h.need - online} more` : "Enough"}</small></div>)}</div>}
      {at && can.length > 0 && <><h2 className="ks-group">Who can come</h2><div className="ks-list">{can.map((x) => <Row key={x.user_id} mark={RIDER} title={x.name!} sub={showNumber(x.phone)} right={<a className="do all" href={`tel:${x.phone}`} aria-label={`Call ${x.name}`}>Call</a>} />)}</div></>}
    </Inner>
  );
}
export function PinPage({ p, onBack, onDone }: { p: WrongPin; onBack: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState<"no" | "yes" | null>(null), [error, setError] = useState<string | null>(null), who = first(p.name);
  const say = async (use: boolean) => { setBusy(use ? "yes" : "no"); setError(null); const e = await answerPin(getClient(), p, use).catch(() => "Could not save. Try again."); setBusy(null); if (e) setError(e); else onDone(); };
  return (
    <Inner title="The pin looks wrong" sub={`${who} · ${p.kitchen}`} onBack={onBack} text={error} loud foot={[{ icon: "close", word: "Leave it", busy: busy === "no", off: !!busy, onClick: () => void say(false) }, { icon: "check", word: "Use this spot", kind: "main", busy: busy === "yes", off: !!busy, onClick: () => void say(true) }]}>
      <CardMap bubbles={[]} pair={{ pin: p.pin, spot: p.spot, name: `${who}'s pin` }} label={`${who}'s pin and the rider's spot, ${p.metres} m apart`} />
      <div className="ks-card" style={{ marginTop: 0 }}><h2>{p.metres} m apart</h2><p>The last {p.stops} deliveries ended at the rider's spot.</p></div>
      <div className="ks-list"><Row mark={RIDER} title="What changes" sub="Every rider is sent to his spot from now on." /><Row sign="user" title="What stays" sub={`${who}'s own pin, as he set it.`} /></div>
    </Inner>
  );
}
const useSeats = (kitchen: string) => {
  const [s, setS] = useState<Seats | null | undefined>(undefined), load = useCallback(async () => setS(await readSeats(getClient(), kitchen).catch(() => null)), [kitchen]);
  useEffect(() => { void load(); }, [load]);
  return { s, load };
};
/** Every seat stands by itself in each kitchen. With more than one kitchen he picks one first. */
export function WhoPage({ kitchens, go, onBack }: { kitchens: KitchenRow[]; go: (p: Go) => void; onBack: () => void }) {
  const on = kitchens.filter((k) => k.active);
  if (on.length === 1) return <Nine k={on[0]} go={go} onBack={onBack} />;
  return <Inner title="Who decides" sub="For every kitchen" onBack={onBack}><Lead title="Each kitchen by itself">What decides in one kitchen changes nothing in another.</Lead><div className="ks-list far">{on.map((k) => <Row key={k.id} sign="hat" title={k.name} onClick={() => go({ k: "whoin", id: k.id })} />)}</div></Inner>;
}
export function Nine({ k, go, onBack }: { k: KitchenRow; go: (p: Go) => void; onBack: () => void }) {
  const { s } = useSeats(k.id), any = s ? DECIDES.some((d) => modeWords(s, k.id, d.kind) === "The model decides") : false;
  if (s === undefined) return <Inner title="Who decides" sub={k.name} onBack={onBack}><Waiting /></Inner>;
  return (
    <Inner title="Who decides" sub={k.name} onBack={onBack}>
      <Lead title={any ? "A model decides something here" : "Fixed rules decide everything"}>A model may watch beside a rule. It decides only after you say yes.</Lead>
      <div className="ks-list far nine">{DECIDES.map((d) => <Row key={d.kind} {...(d.sign === "rider" ? { mark: RIDER } : { sign: d.sign })} title={d.title} sub={s ? modeWords(s, k.id, d.kind) : "The rule"} onClick={s ? () => go({ k: "seat", id: k.id, kind: d.kind }) : undefined} />)}</div>
    </Inner>
  );
}
export function SeatPage({ k, kind, now, onBack }: { k: KitchenRow; kind: DecisionKind; now: number; onBack: () => void }) {
  const { s, load } = useSeats(k.id), d = DECIDES.find((x) => x.kind === kind)!, [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  if (!s) return <Inner title={d.page} sub={k.name} onBack={onBack} text={s === null ? "Could not load. Check your internet." : null} loud foot={s === null ? [{ icon: "retry", word: "Try again", kind: "main", onClick: () => void load() }] : undefined}><Waiting /></Inner>;
  const v = seatView(s, k.id, kind, now), set = async (adviser: string | null) => { setBusy(true); setError(null); const e = await setSeat(getClient(), k.id, kind, adviser).catch(() => "Could not save. Try again."); setBusy(false); if (e) setError(e); else { setAsk(false); await load(); } };
  if (v.seat.mode === "decide") return (
    <Inner title={d.page} sub={k.name} onBack={onBack} text={error} loud foot={[{ icon: "retry", word: "Give it back to the rule", busy, onClick: () => void set(null) }]}>
      <Lead title="The model decides">{`On your yes of ${v.since ?? "today"}. Only in this kitchen.`}</Lead>
      <h2 className="ks-group">The rule stays behind it</h2>
      <div className="ks-list"><Row sign="clock" title="No answer in 1.5 seconds" sub="The rule decides" /><Row sign="retry" title={kind === "promise" ? "Too few orders at this hour" : "3 failures in a row"} sub={kind === "promise" ? "The rule decides" : "The rule decides for 10 minutes"} /><Row sign="check" title="Every choice is written down" sub="What it saw, what it chose, how it went" /></div>
    </Inner>
  );
  return (
    <>
      <Inner title={d.page} sub={k.name} onBack={onBack} foot={v.watched ? [{ icon: "prev", word: "Keep the rule", onClick: onBack }, { icon: "check", word: "Let it decide", kind: v.pass ? "main" : "asleep", off: !v.pass, onClick: () => { setError(null); setAsk(true); } }] : undefined}>
        <Lead title="The rule decides">{d.rule}</Lead>
        {v.watched ? <><h2 className="ks-group">The model beside it</h2><div className="ks-list">{v.checks.map((c) => <Row key={c.title} sign={c.ok ? "check" : "clock"} tone={c.ok ? "g" : undefined} title={c.title} sub={c.sub} />)}</div><p className="as-by" style={{ marginTop: 14 }}>{v.pass ? "It has earned your yes. It may still wait." : "It has not earned your yes yet."}</p></>
          : <By>{s.watching.includes(kind) ? "A model watches. It has nothing to show yet." : "No model watches here."}</By>}
      </Inner>
      {ask && <AskSheet title="Let it decide?" sub={`${d.title}, only in ${k.name}. You can give it back to the rule at any time.`} error={error} onClose={() => setAsk(false)} parts={[{ icon: "prev", word: "Keep the rule", onClick: () => setAsk(false) }, { icon: "check", word: "Let it decide", kind: "main", busy, onClick: () => void set(v.adviser ?? "model@1") }]} />}
    </>
  );
}
