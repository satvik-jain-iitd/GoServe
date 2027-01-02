// CR-0140: What is left? One number for each pot, one answer for all of them. Cooked fills itself; a tap on a dish corrects it, or gives it an answer of its own.
import { useEffect, useRef, useState } from "react";
import { FATES, platesLeft, saveLeft, setCooked, setLeft, type LeftRow } from "../lib/aiKitchen";
import type { WasteFate } from "../brain/wasteLine";
import { useBackCloses } from "../lib/back";
import { getClient } from "../lib/supabase";
import { useSheetFit } from "../ui";
import { Pair } from "../ui/Pair";
import { Row, Sign, StaffPage, StaffTop, type StaffSign } from "../ui/Staff";

const SIGNS: Record<WasteFate, StaffSign> = { staff_meal: "people", given_away: "gift", kept: "clock", thrown: "bin" };
function Counter({ n, label, low = 0, onChange }: { n: number; label: string; low?: number; onChange: (n: number) => void }) {
  return <div className="ks-count" role="group" aria-label={label}><button type="button" aria-label={`Less, ${label}`} disabled={n <= low} onClick={() => onChange(n - 1)}>−</button><output aria-live="polite">{n}</output><button type="button" aria-label={`More, ${label}`} disabled={n >= 999} onClick={() => onChange(n + 1)}>+</button></div>;
}
const Where = ({ now, label, onPick }: { now: WasteFate | null; label: string; onPick: (f: WasteFate) => void }) => (
  <div className="ui-say-grid" role="group" aria-label={label}>{FATES.map(([k, words]) => <button key={k} type="button" aria-pressed={now === k} onClick={() => onPick(k)}><Sign name={SIGNS[k]} size={21} /><span>{words}</span></button>)}</div>
);
type MenuDish = { id: string; name: string; image_url?: string | null };
export function KitchenLeft({ kitchen, day, first, menu, onClose, onSaved }: { kitchen: string; day: string; first: LeftRow[]; menu: MenuDish[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [rows, setRows] = useState(first), [all, setAll] = useState<WasteFate | null>(() => { const own = [...new Set(first.map((r) => r.own).filter(Boolean))]; return own.length === 1 ? own[0] : null; });
  const [one, setOne] = useState<string | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  useBackCloses(true, () => { if (!busy) onClose(); });
  const left = rows.reduce((n, r) => n + r.left, 0), date = new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  const put = (id: string, f: (r: LeftRow) => LeftRow) => { setError(null); setRows((l) => l.map((r) => (r.dish === id ? f(r) : r))); };
  const save = async () => {
    setBusy(true); setError(null);
    const no = await saveLeft(getClient(), kitchen, day, rows, all).catch(() => "Could not save. Tap Save again.");
    if (!no) { await onSaved().catch(() => undefined); onClose(); return; }
    setBusy(false); setError(no);
  };
  const open = rows.find((r) => r.dish === one);
  // CR-0195: cooked and never sold: the cook picks it from the menu and it joins the list at 0.
  const [picking, setPicking] = useState(false), unlisted = menu.filter((d) => !rows.some((r) => r.dish === d.id));
  const add = (d: MenuDish) => { setPicking(false); setRows((l) => [...l, { dish: d.id, name: d.name, image: d.image_url ?? null, sold: 0, kept: 0, left: 0, cooked: 0, own: null, fixed: false }]); };
  return (
    <section className="ui-page ks-left" role="dialog" aria-modal="true" aria-label="What is left?">
      <StaffTop title="What is left?" sub={`Today, ${date}`} onBack={onClose} />
      <StaffPage>
        <div className="ks-card ks-lead" style={{ marginTop: 0 }}>Plates left in each pot<small>All sold? Leave it at 0.</small></div>
        <div className="ks-list">{rows.map((r) => (
          <div key={r.dish} className="ks-potrow"><Row sign="bowl" image={r.image} title={r.name} label={`${r.name}, correct it`} sub={r.sold > 0 ? `${r.sold} sold` : "Not sold today"} onClick={() => setOne(r.dish)} right={<></>} /><Counter n={r.left} label={`left of ${r.name}`} onChange={(n) => put(r.dish, (x) => setLeft(x, n))} /></div>
        ))}</div>
        {unlisted.length > 0 && <button type="button" className="ks-add" onClick={() => setPicking(true)}><Sign name="plus" size={20} /><span>Another dish was left</span></button>}
        {left > 0 && <><h2 className="ks-group">{left === 1 ? "Where does the 1 plate go?" : `Where do the ${left} plates go?`}</h2><Where now={all} label="Where do they go?" onPick={(f) => { setError(null); setAll(f); setRows((l) => l.map((r) => ({ ...r, own: null }))); }} /></>}
      </StaffPage>
      <div className="ks-foot">{error && <p role="alert" className="ui-field-error">{error}</p>}<Pair parts={[{ icon: "close", word: "Close", off: busy, onClick: onClose }, { icon: "check", word: "Save", kind: "main", busy, onClick: () => void save() }]} /></div>
      {picking && <PickSheet dishes={unlisted} onClose={() => setPicking(false)} onPick={add} />}
      {open && <DishSheet row={open} date={date} all={all} onClose={() => setOne(null)} onDone={(r) => { put(open.dish, () => r); setOne(null); }} />}
    </section>
  );
}
function DishSheet({ row, date, all, onClose, onDone }: { row: LeftRow; date: string; all: WasteFate | null; onClose: () => void; onDone: (r: LeftRow) => void }) {
  const [r, setR] = useState(row), fit = useSheetFit(), box = useRef<HTMLElement>(null);
  useBackCloses(true, onClose);
  useEffect(() => { box.current?.focus({ preventScroll: true }); const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section ref={box} tabIndex={-1} className="ui-sheet ks-sheet ks-pot" role="dialog" aria-modal="true" aria-label={row.name} onClick={(e) => e.stopPropagation()}>
        <div className="ks-over"><span>Today, {date}</span></div>
        <h2>{row.name}</h2>
        <div className="ks-list">
          <Row bare title="Cooked" sub={`${r.sold} sold and ${r.left} left${r.kept > 0 ? `, ${r.kept} from yesterday` : ""}`} right={<Counter n={r.cooked} label="cooked" low={Math.max(0, r.left - r.kept)} onChange={(n) => setR((x) => setCooked(x, n))} />} />
          <Row bare title="Left" right={<Counter n={r.left} label="left" onChange={(n) => setR((x) => setLeft(x, n))} />} />
        </div>
        {r.left > 0 && <><p className="ks-ask">{r.left === 1 ? "Where does it go?" : "Where do they go?"}</p><Where now={r.own ?? all} label={`Where does ${row.name} go?`} onPick={(f) => setR((x) => ({ ...x, own: f }))} /></>}
        <Pair parts={[{ icon: "close", word: "Close", onClick: onClose }, { icon: "check", word: "Done", kind: "main", onClick: () => onDone(r) }]} />
      </section>
    </div>
  );
}
function PickSheet({ dishes, onClose, onPick }: { dishes: MenuDish[]; onClose: () => void; onPick: (d: MenuDish) => void }) {
  const fit = useSheetFit();
  useBackCloses(true, onClose);
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section className="ui-sheet ks-sheet" role="dialog" aria-modal="true" aria-label="Which dish?" onClick={(e) => e.stopPropagation()}>
        <div className="ui-sheet-head"><h2>Which dish?</h2><button type="button" className="ui-link ui-sheet-close" onClick={onClose}>Close</button></div>
        <p className="ks-pick-note">On the menu, not in the list yet. Tap one.</p>
        <div className="ks-pick">{dishes.map((d) => <button key={d.id} type="button" onClick={() => onPick(d)}>{d.image_url ? <img src={d.image_url} alt="" /> : <i aria-hidden="true"><Sign name="bowl" size={28} /></i>}<span>{d.name}</span></button>)}</div>
      </section>
    </div>
  );
}
export const leftWords = (counts: { left: number }[]): string => { const n = counts.reduce((x, c) => x + c.left, 0); return n === 0 ? "Nothing is left" : `${platesLeft(n)} left`; };
