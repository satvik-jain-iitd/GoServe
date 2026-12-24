// CR-0098, 0103, 0141 (before: story 1680): the card under the bill of a delivered order. "How was it?" with the stars of the food and the rider, saved on the tap; after the words were sent the same card
// thanks, says what happens after a bad meal, or that the money is back. useOrderEnd holds it all, because the bar at the foot of the page follows it.
import { useCallback, useEffect, useRef, useState } from "react";
import { capture } from "../lib/analytics";
import { formatRupees } from "../lib/money";
import { putPhoto, readEnd, sayOrder, smallPhoto, type About, type End, type Say } from "../lib/orderEnd";
import { rowSaver, saveRating, type RowState } from "../lib/rating";
import { getClient } from "../lib/supabase";

const STAR = "M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z";
const NAMES: Record<About, string> = { food: "Food", rider: "Rider" };
export type OrderEnd = {
  ready: boolean; failed: boolean; hasRider: boolean; stars: Record<About, number | null>; saved: End | null; bad: boolean;
  starred: boolean; sent: boolean; low: boolean; paidBack: number | null;   // sent: the words went out for the stars that stand now. low: and the food was bad, so a person reads it
  tap: (f: About, n: number) => void; say: (s: Say) => Promise<void>; photo: (f: File) => Promise<string>;
};

export function useOrderEnd(orderId: string, on: boolean, hadRider = true): OrderEnd {   // hadRider: from the page's own order, used when the read fails
  const [saved, setSaved] = useState<End | null | "failed">(null);
  const [rows, setRows] = useState<Partial<Record<About, RowState>>>({}), [again, setAgain] = useState(false);
  const savers = useRef<Partial<Record<About, ReturnType<typeof rowSaver>>>>({});
  useEffect(() => {
    setSaved(null); setRows({}); setAgain(false); savers.current = {};
    if (!on) return;
    let live = true;
    readEnd(getClient(), orderId).then((r) => live && setSaved(r), () => live && setSaved("failed"));
    return () => { live = false; };
  }, [orderId, on]);
  const end = saved === "failed" ? null : saved;
  const stars = { food: rows.food?.shown ?? end?.food ?? null, rider: rows.rider?.shown ?? end?.rider ?? null };
  const hasRider = end ? end.has_rider : hadRider;
  const tap = (f: About, n: number) => {
    savers.current[f] ??= rowSaver(f, end?.[f] ?? null, (x, s) => saveRating(getClient(), orderId, x, s), (s) => setRows((r) => ({ ...r, [f]: s })), (p) => capture("rating_saved", p));
    if (n !== stars[f]) setAgain(true);   // other stars, other question: Share feedback wakes again
    savers.current[f].tap(n);
  };
  const say = useCallback(async (s: Say) => {
    const complaint = await sayOrder(getClient(), orderId, s);
    if (s.about !== "cancel") setAgain(false);
    setSaved((e) => { const b: End = e && e !== "failed" ? e : { food: null, rider: null, has_rider: hadRider, rider_name: null, said: {}, complaint: null, back: null }; return { ...b, complaint: complaint ?? b.complaint, said: { ...b.said, [s.about]: { reasons: s.reasons, words: s.words || null, dishes: s.dishes ?? [], photos: s.photos ?? [] } } }; });
  }, [orderId, hadRider]);
  const photo = useCallback(async (f: File) => putPhoto(getClient(), orderId, await smallPhoto(f)), [orderId]);
  const sent = !again && !!end?.said.food, back = end?.back;
  return { ready: saved !== null, failed: saved === "failed" && !Object.keys(rows).length, hasRider, stars, saved: end, bad: Object.values(rows).some((r) => r?.failed), starred: stars.food !== null && (!hasRider || stars.rider !== null) && !Object.values(rows).some((r) => r?.failed),
    sent, low: sent && (stars.food ?? 5) <= 2, paidBack: back?.done ? back.paise : null, tap, say, photo };
}

export function RateCard({ end, photo }: { end: OrderEnd; photo: string | null }) {   // photo: of the dish the words were about
  if (!end.ready) return null;   // the saved stars come first, so a filled row never shows empty for a moment
  const { paidBack, low, sent } = end;
  return (
    <section className="ui-rate" aria-labelledby="ui-rate-h">
      <div className="ui-rate-head"><h2 id="ui-rate-h">{paidBack !== null ? "Your money is back." : low ? "Sorry about this meal." : sent ? "Thank you. We read every note." : "How was it?"}</h2><span role="status" className="ui-rate-ok">{end.bad ? "Not saved" : end.failed ? "Not loaded" : ""}</span></div>
      {paidBack !== null ? <p className="ui-rate-next">We sent {formatRupees(paidBack)} {end.saved?.back?.to_upi ? "to your UPI" : "back to where you paid from"}. Sorry about this meal.</p>
        : low && <p className="ui-rate-next">{photo && <img src={photo} alt="" />}<span>A person reads this and calls you within a day. If we got it wrong, you get all your money back.</span></p>}
      {(end.hasRider ? (["food", "rider"] as const) : (["food"] as const)).map((f) => (
        <div key={f} role="group" aria-label={NAMES[f]} className="ui-rate-row">
          <span>{NAMES[f]}</span>
          <span className="ui-rate-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n} of 5`} aria-pressed={n <= (end.stars[f] ?? 0)} onClick={() => end.tap(f, n)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
              </button>
            ))}
          </span>
        </div>
      ))}
      {end.bad && <p role="alert" className="ui-rate-error">Could not save. Tap a star again.</p>}
    </section>
  );
}
