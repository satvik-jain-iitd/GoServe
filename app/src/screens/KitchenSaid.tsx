// CR-0114: what customers said about the food, the last 7 days: the stars, what to make better, their words with the low ones first, and what they loved. No name and no number is ever here.
import { useBackCloses } from "../lib/back";
import type { Said } from "../lib/kitchenDay";
import { reasonOf } from "../lib/orderEnd";
import { ReasonSign } from "../ui/ReasonIcons";
import { StaffPage, StaffTop } from "../ui/Staff";

const STAR = "M12 3.500l2.700 5.500 6 .9-4.300 4.200 1 6L12 17.300 6.600 20.100l1-6L3.300 9.900l6-.9z";
const Star = ({ size }: { size: number }) => <svg className="ks-star" aria-hidden="true" viewBox="0 0 24 24" width={size} height={size}><path d={STAR} /></svg>;
const day = (iso: string, now: number) => {
  const d = new Date(iso), days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : d.toLocaleDateString("en-GB", { weekday: "long" });
};
export const saidLine = (s: Said): string => (s.food === null ? "No stars yet this week" : [`Food ${s.food.toFixed(1)}`, s.better[0] && `${s.better[0].n} said ${reasonOf(s.better[0].reason)[1]}`].filter(Boolean).join(" · "));

export function KitchenSaid({ said, now, onBack }: { said: Said; now: number; onBack: () => void }) {
  useBackCloses(true, onBack);
  const reason = (loved: boolean) => (r: { reason: string; n: number; dish?: string | null; dish_n?: number | null }) => {
    const [icon, words] = reasonOf(r.reason, loved);
    return <div key={r.reason} className="ks-row"><span className="pi" aria-hidden="true"><ReasonSign name={icon} /></span><span className="w"><b>{words}</b>{r.dish && (r.dish_n ?? 0) > 1 && <small>{r.dish} {r.dish_n} times</small>}</span><span className="n">{r.n}</span></div>;
  };
  return (
    <section className="ui-page ks-said" role="dialog" aria-modal="true" aria-label="What customers said">
      <StaffTop title="What customers said" sub="The food, last 7 days" onBack={onBack} />
      <StaffPage>
        <div className="ks-card ks-score">{said.food === null ? <p>No stars yet this week. They come after the food is delivered.</p> : <><b>{said.food.toFixed(1)}</b><Star size={30} /><p>From {said.orders} {said.orders === 1 ? "order" : "orders"} with stars</p></>}</div>
        {said.better.length > 0 && <><h2 className="ks-group">To make better</h2><div className="ks-list">{said.better.map(reason(false))}</div></>}
        {said.words.length > 0 && <><h2 className="ks-group">In their words</h2><div className="ks-list">{said.words.map((w, i) => (
          <div key={i} className="ks-row quote"><span className="sr" aria-label={`${w.stars} stars`}>{w.stars}<Star size={18} /></span><span className="w"><b>“{w.words}”</b><small>{[w.dish, w.reason && reasonOf(w.reason, w.stars === 5)[1], day(w.at, now)].filter(Boolean).join(" · ")}</small></span></div>
        ))}</div></>}
        {said.loved.length > 0 && <><h2 className="ks-group">They loved</h2><div className="ks-list">{said.loved.map(reason(true))}</div></>}
      </StaffPage>
    </section>
  );
}
