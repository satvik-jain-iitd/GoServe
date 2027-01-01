// CR-0114, 0123: what customers said, the last 7 days, for the cook (the food) and for the rider (himself). The cook reads what to make better first, with the low words on top; the rider what they loved first, and his low
// ones only as counts: he knows the doors. No name and no number is ever here.
import { useBackCloses } from "../lib/back";
import type { Said } from "../lib/kitchenDay";
import type { RiderSaid } from "../lib/riderDay";
import { reasonOf } from "../lib/orderEnd";
import { ReasonSign } from "../ui/ReasonIcons";
import { StaffPage, StaffTop } from "../ui/Staff";

const STAR = "M12 3.500l2.700 5.500 6 .9-4.300 4.200 1 6L12 17.300 6.600 20.100l1-6L3.300 9.900l6-.9z";
const Star = ({ size }: { size: number }) => <svg className="ks-star" aria-hidden="true" viewBox="0 0 24 24" width={size} height={size}><path d={STAR} /></svg>;
const day = (iso: string, now: number) => {
  const d = new Date(iso), days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : d.toLocaleDateString("en-GB", { weekday: "long" });
};
const line = (who: string, score: number | null, top?: { reason: string; n: number }, loved = false): string => (score === null ? "No stars yet" : [`${who} ${score.toFixed(1)}`.trim(), top && `${top.n} said ${reasonOf(top.reason, loved)[1]}`].filter(Boolean).join(" · "));
export const saidLine = (s: Said): string => line("Food", s.food, s.better[0] ?? s.loved[0], !s.better[0]);
export const riderSaidLine = (s: RiderSaid, who = "You"): string => line(who, s.rider, s.loved[0] ?? s.better[0], !!s.loved[0]);
type Count = { reason: string; n: number; dish?: string | null; dish_n?: number | null };
type Quote = { stars: number; words: string; under: string };

function SaidPage({ sub, score, orders, none, better, loved, quotes, lovedFirst, onBack }: { sub: string; score: number | null; orders: number; none: string; better: Count[]; loved: Count[]; quotes: Quote[]; lovedFirst?: boolean; onBack: () => void }) {
  useBackCloses(true, onBack);
  const group = (title: string, l: Count[], good: boolean) => l.length > 0 && <><h2 className="ks-group">{title}</h2><div className={lovedFirst ? "ks-list tight" : "ks-list"}>{l.map((r) => {
    const [icon, words] = reasonOf(r.reason, good);
    return <div key={r.reason} className="ks-row"><span className="pi" aria-hidden="true"><ReasonSign name={icon} /></span><span className="w"><b>{words}</b>{r.dish && (r.dish_n ?? 0) > 1 && <small>{r.dish} {r.dish_n} times</small>}</span><span className="n">{r.n}</span></div>;
  })}</div></>;
  const words = quotes.length > 0 && <><h2 className="ks-group">In their words</h2><div className="ks-list">{quotes.map((w, i) => (
    <div key={i} className="ks-row quote"><span className="sr" role="img" aria-label={`${w.stars} stars`}>{w.stars}<Star size={18} /></span><span className="w"><b>“{w.words}”</b>{w.under && <small>{w.under}</small>}</span></div>
  ))}</div></>;
  const good = group("They loved", loved, true), bad = group("To make better", better, false);
  const page = (
    <>
      <StaffTop title="What customers said" sub={sub} onBack={onBack} />
      <StaffPage>
        <div className="ks-card ks-score">{score === null ? <p>{none}</p> : <><b>{score.toFixed(1)}</b><Star size={30} /><p>From {orders} {orders === 1 ? "order" : "orders"} with stars</p></>}</div>
        {lovedFirst ? <>{good}{bad}{words}</> : <>{bad}{words}{good}</>}
      </StaffPage>
    </>
  );
  return lovedFirst ? page : <section className="ui-page ks-said" role="dialog" aria-modal="true" aria-label="What customers said">{page}</section>;   // as drawn: the cook's page lies over the tabs, the rider's keeps them
}
export const KitchenSaid = ({ said, now, onBack }: { said: Said; now: number; onBack: () => void }) => <SaidPage sub="The food, last 7 days" score={said.food} orders={said.orders} none="No stars yet. They come after the food is delivered." better={said.better} loved={said.loved} onBack={onBack}
  quotes={said.words.map((w) => ({ stars: w.stars, words: w.words, under: [w.dish, w.reason && reasonOf(w.reason, w.stars === 5)[1], day(w.at, now)].filter(Boolean).join(" · ") }))} />;
export const RiderSaidPage = ({ said, onBack, sub = "You, last 7 days" }: { said: RiderSaid; onBack: () => void; sub?: string }) => <SaidPage lovedFirst sub={sub} score={said.rider} orders={said.orders} none="No stars yet. They change once a day, in the morning." better={said.better} loved={said.loved} onBack={onBack}
  quotes={said.words.map((w) => ({ stars: w.stars, words: w.words, under: w.reasons.map((r) => reasonOf(r, true)[1]).join(" · ") }))} />;
