// Story 1680 (epic 2002, owner 7 Dec 2026, frames fbv1 1 and 2): "How was it?" under the slip of a delivered order. Food and Rider, five stars
// each; a tap saves at once and a tap on another star changes it. The head's right keeps a fixed place for one short word, so nothing moves.
import { useEffect, useRef, useState } from "react";
import { capture } from "../lib/analytics";
import { readRating, rowSaver, saveRating, type Field, type RowState, type Saved } from "../lib/rating";
import { getClient } from "../lib/supabase";

const STAR = "M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z";
const NAMES: Record<Field, string> = { food: "Food", rider: "Rider" };

export function RateCard({ orderId, hadRider = true }: { orderId: string; hadRider?: boolean }) {   // hadRider: from the page's own order, used when the read fails
  const [saved, setSaved] = useState<Saved | null | "failed">(null);
  const [rows, setRows] = useState<Partial<Record<Field, RowState>>>({});
  useEffect(() => {
    let on = true;
    readRating(getClient(), orderId).then((r) => on && setSaved(r ?? { food: null, rider: null, has_rider: true }), () => on && setSaved("failed"));
    return () => { on = false; };
  }, [orderId]);
  if (saved === null) return null;   // the saved stars come first, so a filled row never shows empty for a moment
  const start = saved === "failed" ? { food: null, rider: null, has_rider: hadRider } : saved;
  const states = Object.values(rows);
  const failed = states.some((s) => s?.failed);
  const head = failed ? "Not saved" : states.some((s) => s && !s.busy && s.saved !== null) ? "Saved ✓" : saved === "failed" ? "Not loaded" : "";
  const fields: Field[] = start.has_rider ? ["food", "rider"] : ["food"];
  return (
    <section className="ui-rate" aria-labelledby="ui-rate-h">
      <div className="ui-rate-head"><h2 id="ui-rate-h">How was it?</h2><span role="status" className="ui-rate-ok">{head}</span></div>
      {fields.map((f) => (
        <StarRow key={f} order={orderId} field={f} saved={start[f]} onState={(s) => setRows((r) => ({ ...r, [f]: s }))} />
      ))}
      {failed && <p role="alert" className="ui-rate-error">Could not save. Tap a star again.</p>}
    </section>
  );
}

function StarRow({ order, field, saved, onState }: { order: string; field: Field; saved: number | null; onState: (s: RowState) => void }) {
  const [shown, setShown] = useState<number | null>(saved);
  const saver = useRef<ReturnType<typeof rowSaver> | null>(null);
  const tell = useRef(onState);
  tell.current = onState;
  saver.current ??= rowSaver(field, saved, (f, n) => saveRating(getClient(), order, f, n), (s) => { setShown(s.shown); tell.current(s); }, (p) => capture("rating_saved", p));
  return (
    <div role="group" aria-label={NAMES[field]} className="ui-rate-row">
      <span>{NAMES[field]}</span>
      <span className="ui-rate-stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} of 5`} aria-pressed={shown !== null && n <= shown} onClick={() => saver.current!.tap(n)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
          </button>
        ))}
      </span>
    </div>
  );
}
