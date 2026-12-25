// CR-0132: the menu on its own page, and one page for a new and an old dish: the photo first, as large as on the menu, then the name, the price, its part of the menu, the short line, two switches.
import { useCallback, useEffect, useMemo, useState } from "react";
import { addDish, deleteDish, listDishes, PHOTO_TYPES, photoProblem, rupeesToPaise, setDish, uploadDishPhoto, type DishChange, type DishRow, type KitchenRow } from "../lib/admin";
import { formatRupees } from "../lib/money";
import { getClient } from "../lib/supabase";
import { dishProblem } from "../lib/validate";
import { Waiting } from "../ui";
import { Field, Inner, Next, Pick, Switch, Two, TypeSheet } from "../ui/Admin";
import { Quiet, Row, Sign, StaffTop } from "../ui/Staff";
import type { Go } from "./AdminScreen";

const PARTS = ["Thali", "Mains", "Rice", "Breads", "Snacks", "Drinks", "Sweets"];
/** The parts this kitchen has, in their own spelling, then the usual ones. */
export const partsOf = (dishes: { category: string | null }[]): string[] => { const out: string[] = []; for (const c of [...dishes.map((d) => d.category?.trim() ?? ""), ...PARTS]) if (c && !out.some((x) => x.toLowerCase() === c.toLowerCase())) out.push(c); return out; };
export const offLine = (d: DishRow): string | undefined => (d.available !== false ? undefined : d.ran_out_at ? "Sold out today. Back tomorrow." : "Not on the menu.");

function useDishes(kitchen: string) {
  const [dishes, setDishes] = useState<DishRow[] | null>(null), [down, setDown] = useState(false);
  const load = useCallback(async () => { setDown(false); try { setDishes(await listDishes(getClient(), kitchen)); } catch { setDown(true); } }, [kitchen]);
  useEffect(() => { void load(); }, [load]);
  return { dishes, down, load };
}
const Down = ({ title, sub, onBack, onAgain }: { title: string; sub: string; onBack: () => void; onAgain: () => void }) => <Inner title={title} sub={sub} onBack={onBack} foot={[{ icon: "retry", word: "Try again", kind: "main", onClick: onAgain }]}><Quiet sign="retry" title="Could not load">Check your internet and try again.</Quiet></Inner>;

export function MenuPage({ k, onBack, go }: { k: KitchenRow; onBack: () => void; go: (p: Go) => void }) {
  const { dishes, down, load } = useDishes(k.id);
  if (!dishes) return down ? <Down title="Menu" sub={k.name} onBack={onBack} onAgain={() => void load()} /> : <><StaffTop title="Menu" sub={k.name} onBack={onBack} /><Waiting /></>;
  return (
    <Inner title="Menu" sub={k.name} onBack={onBack} foot={[{ icon: "plus", word: "Add a dish", onClick: () => go({ k: "dish", kitchen: k.id, id: null }) }]}>
      {dishes.length === 0 ? <Quiet sign="bowl" title="No dish yet">Customers see this kitchen when it has a dish.</Quiet> : <div className="ks-card rows bare" role="group" aria-label="Dishes">{dishes.map((d) => <Row key={d.id} sign="bowl" image={d.image_url} out={d.available === false} title={d.name} sub={offLine(d)} end={<span className="m">{formatRupees(d.price_paise)}</span>} onClick={() => go({ k: "dish", kitchen: k.id, id: d.id })} />)}</div>}
    </Inner>
  );
}

export function DishPage({ k, id, onBack }: { k: KitchenRow; id: string | null; onBack: () => void }) {
  const { dishes, down, load } = useDishes(k.id), d = id ? dishes?.find((x) => x.id === id) : undefined, title = id ? d?.name ?? "Dish" : "Add a dish";
  if (!dishes) return down ? <Down title={title} sub={k.name} onBack={onBack} onAgain={() => void load()} /> : <><StaffTop title={title} sub={k.name} onBack={onBack} /><Waiting /></>;
  if (id && !d) return <Inner title="Dish" sub={k.name} onBack={onBack}><Quiet sign="bowl" title="This dish is gone">It is not on the menu any more.</Quiet></Inner>;
  return <DishForm k={k} d={d ?? null} parts={partsOf(dishes)} onBack={onBack} />;
}
function DishForm({ k, d, parts, onBack }: { k: KitchenRow; d: DishRow | null; parts: string[]; onBack: () => void }) {
  const start = { name: d?.name ?? "", price: d ? String(d.price_paise / 100) : "", part: d?.category ?? "", line: d?.description ?? "", veg: d ? d.veg !== false : true, on: d ? d.available !== false : true };
  const [f, setF] = useState(start), [photo, setPhoto] = useState<File | null>(null), [more, setMore] = useState(!!d), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [leaving, setLeaving] = useState(false), [word, setWord] = useState("");
  const set = <K extends keyof typeof f>(key: K) => (v: (typeof f)[K]) => { setF((o) => ({ ...o, [key]: v })); setError(null); };
  const shown = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (shown) URL.revokeObjectURL(shown); }, [shown]);
  const dirty = !d || !!photo || (Object.keys(start) as (keyof typeof start)[]).some((x) => (typeof f[x] === "string" ? (f[x] as string).trim() : f[x]) !== start[x]);
  const save = async () => {
    const paise = rupeesToPaise(f.price), wrong = dishProblem({ name: f.name, price: f.price, category: f.part, description: f.line });
    if (wrong || paise === null) return setError(wrong ?? "Type the price in rupees, for example 220.");
    setBusy(true); setError(null);
    let e: string | null = null;
    if (!d) e = await addDish(getClient(), { kitchenId: k.id, name: f.name.trim(), paise, veg: f.veg, category: f.part, description: f.line, photo });
    else {
      const c: DishChange = {};
      if (f.name.trim() !== d.name) c.name = f.name.trim();
      if (paise !== d.price_paise) c.price_paise = paise;
      if (f.part !== (d.category ?? "")) c.category = f.part || null;
      if (f.line.trim() !== (d.description ?? "")) c.description = f.line.trim() || null;
      if (f.veg !== start.veg) c.veg = f.veg;
      if (f.on !== start.on) c.available = f.on;
      if (photo) { const url = await uploadDishPhoto(getClient(), k.id, photo); if (url) c.image_url = url; else e = "The photo could not be uploaded. Try again."; }
      if (!e && Object.keys(c).length) e = await setDish(getClient(), d.id, c);
    }
    setBusy(false);
    if (e) setError(e); else onBack();
  };
  const remove = async () => { setBusy(true); const e = await deleteDish(getClient(), d!.id); setBusy(false); if (e) setError(e); else { setLeaving(false); onBack(); } };
  const file = <input type="file" accept={PHOTO_TYPES.join(",")} aria-label={d ? "Change photo" : "Take or choose a photo"} onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; if (!x) return; const wrong = photoProblem(x); if (wrong) setError(wrong); else { setPhoto(x); setError(null); } }} />, src = shown ?? d?.image_url ?? null;
  return (
    <>
      <Inner title={d?.name ?? "Add a dish"} sub={k.name} onBack={onBack} text={leaving ? null : error} loud foot={[{ icon: "close", word: d ? "Cancel" : "Not now", off: !dirty, onClick: onBack }, { icon: "check", word: d ? "Save" : "Add dish", kind: "main", off: !dirty, busy: busy && !leaving, onClick: () => void save() }]}>
        {src ? <div className="as-photo dish"><img src={src} alt={d?.name ?? ""} /><label className="change"><Sign name="cam" size={20} />Change photo{file}</label></div> : <label className="as-photo none"><Sign name="cam" size={34} stroke={1.7} /><span>Take or choose a photo</span>{file}</label>}
        <div className="as-form">
          <Field label="Dish name" placeholder="Name" maxLength={60} autoComplete="off" autoFocus={!d} value={f.name} onChange={set("name")} />
          <Two><Field label="Price" placeholder="₹" inputMode="decimal" autoComplete="off" value={f.price && `₹${f.price}`} onChange={(v) => set("price")(v.replace(/[^\d.]/g, ""))} /><Pick label="Part of the menu" value={f.part} empty="Pick one" list={parts.map((p) => [p, p])} onChange={set("part")} /></Two>
          {more ? <Field label="Short line" note="(optional)" maxLength={60} autoComplete="off" value={f.line} onChange={set("line")} /> : <button type="button" className="as-more" onClick={() => setMore(true)}><Sign name="plus" size={20} stroke={2.2} />Short line about the dish</button>}
        </div>
        <div className="ks-list first">
          <Switch title="Veg" on={f.veg} onChange={set("veg")} />
          {d && <Switch title="On the menu" sub="Off is sold out for today. Back tomorrow." on={f.on} onChange={set("on")} />}
        </div>
        {d && <div className="ks-list first"><Row sign="bin" danger title="Delete this dish" onClick={() => { setError(null); setLeaving(true); }} /></div>}
      </Inner>
      {leaving && d && <TypeSheet title={`Delete ${d.name}?`} sub="It leaves the menu now, with its photo. Past orders keep its name and price." small={<Next small="Only out for today?" solid>Turn off On the menu. It is back tomorrow by itself.</Next>} word="DELETE" act="Delete" icon="bin" keep="Keep it" value={word} onValue={setWord} busy={busy} error={error} onDo={() => void remove()} onClose={() => { setLeaving(false); setWord(""); setError(null); }} />}
    </>
  );
}
