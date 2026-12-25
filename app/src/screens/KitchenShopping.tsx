// Tomorrow's shopping. CR-0147: the list by shop, to share. CR-0191: what the kitchen types in for it: what it buys, what is in the store, and what was bought.
import { useEffect, useState } from "react";
import { useBackCloses } from "../lib/back";
import { bigUnit, removeThing, saveBought, saveCount, saveThing, shoppingOf, shoppingText, type BuyRead, type Line, type Thing } from "../lib/shopping";
import { getClient } from "../lib/supabase";
import { Bar, Field, Pick, Two } from "../ui/Admin";
import { Pair } from "../ui/Pair";
import { Row, Sign, StaffPage, StaffTop } from "../ui/Staff";
import { Sheet } from "./KitchenAsleep";

type Page = { kitchen: string; a: BuyRead; reload: () => Promise<void> };
const number = (set: (v: string) => void) => (v: string) => set(v.replace(/[^\d.,]/g, "").slice(0, 9));
const inside = (item: string) => (/^.[A-Z]/.test(item) ? item : item[0].toLowerCase() + item.slice(1));   // "Did you buy rice?", but MDH stays MDH
const byShop = (things: Thing[]): [string, Thing[]][] => { const m = new Map<string, Thing[]>(); things.forEach((t) => m.set(t.vendor ?? "Any shop", [...(m.get(t.vendor ?? "Any shop") ?? []), t])); return [...m]; };
const NEW = "\u0000new";
/** The shops there are, and a new one: its name is asked under it. */
function ShopField({ shops, value, onChange }: { shops: string[]; value: string; onChange: (v: string) => void }) {
  const [fresh, setFresh] = useState(shops.length === 0);
  return <>{shops.length > 0 && <Pick label="Shop" value={fresh ? NEW : value} list={[...shops.map((s): [string, string] => [s, s]), [NEW, "A new shop"]]} onChange={(v) => { setFresh(v === NEW); onChange(v === NEW ? "" : v); }} />}{fresh && <Field label={shops.length ? "Its name" : "Shop"} value={value} maxLength={40} autoComplete="off" onChange={onChange} />}</>;
}
const Says = ({ error }: { error: string | null }) => (error ? <p className="ks-msg bad" role="alert">{error}</p> : null);

export function ShoppingPage({ kitchen, a, reload, onClose }: Page & { onClose: () => void }) {
  const s = shoppingOf(a, kitchen), [things, setThings] = useState(false), [counting, setCounting] = useState(false), [buying, setBuying] = useState<{ t: Thing; line: Line | null } | null>(null), [note, setNote] = useState<string | null>(null);
  const day = new Date(`${a.day}T12:00:00+05:30`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).replace(/^(\w+),? /, "$1, ");
  useBackCloses(true, onClose);
  useEffect(() => { if (!s) setThings(true); }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- a moment after this page, so that Back closes What you buy first
  const share = async () => { const text = shoppingText(s!, `Shopping for ${day}`); try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setNote("Copied. Send it to the shop."); } } catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setNote("Could not share it. Try again."); } };
  const tap = (item: string, line: Line | null) => () => { const t = a.items.find((i) => i.item === item); if (t) setBuying({ t, line }); };
  return (<>
    {s && <section className="ui-page ks-left" role="dialog" aria-modal="true" aria-label="Tomorrow's shopping">
      <StaffTop title="Tomorrow's shopping" sub={day} onBack={onClose} />
      <StaffPage>
        <div className="ks-card ks-lead" style={{ marginTop: 0 }}>{s.orders ? `For about ${s.orders} ${s.orders === 1 ? "order" : "orders"}` : "From what you bought before"}<small>What is still in the store is taken off.</small></div>
        {s.shops.map((x) => <div key={x.shop} className="ks-shop"><h2 className="ks-group">{x.shop}</h2><div className="ks-list">{x.lines.map((l) => <Row key={l.item} bare title={l.item} sub={l.paid ? `Bought, ${l.paid}` : undefined} right={l.amount ? <span className="m">{l.amount}</span> : <Sign name="check" size={22} stroke={2.4} />} onClick={tap(l.item, l)} />)}</div></div>)}
        {s.open.length > 0 && <div className="ks-shop"><h2 className="ks-group">You decide how much</h2><div className="ks-list">{s.open.map((o) => <Row key={o.item} bare title={o.item} sub={o.left} onClick={tap(o.item, null)} />)}</div></div>}
        {s.count.length > 0 && <div className="ks-shop"><h2 className="ks-group">Count these first</h2><div className="ks-list">{s.count.map((c) => <Row key={c} bare title={c} sub="No count in the last 2 days" onClick={() => setCounting(true)} />)}</div></div>}
        <div className="ks-list ks-end"><Row sign="bag" title="What you buy" sub="Add, change or count the store" onClick={() => setThings(true)} /></div>
      </StaffPage>
      {s.shops.some((x) => x.lines.some((l) => l.amount)) && <div className="ks-foot">{note && <p role="status">{note}</p>}<Pair parts={[{ icon: "send", word: "Share the list", kind: "main", onClick: () => void share() }]} /></div>}
      {buying && <BoughtSheet kitchen={kitchen} a={a} reload={reload} thing={buying.t} line={buying.line} onClose={() => setBuying(null)} />}
      {counting && <CountPage kitchen={kitchen} a={a} reload={reload} onClose={() => setCounting(false)} />}
    </section>}
    {things && <ThingsPage kitchen={kitchen} a={a} reload={reload} onClose={s ? () => setThings(false) : onClose} />}
  </>);   // the first time there is nothing to show but the place to write it down
}

function ThingsPage({ kitchen, a, reload, onClose }: Page & { onClose: () => void }) {
  const [sheet, setSheet] = useState<Thing | "new" | null>(null), [counting, setCounting] = useState(false), shops = byShop(a.items), n = a.items.length;
  useBackCloses(true, onClose);
  return (
    <section className="ui-page ks-left" role="dialog" aria-modal="true" aria-label="What you buy">
      <StaffTop title="What you buy" sub={n ? `${n} ${n === 1 ? "thing" : "things"} from ${shops.length} ${shops.length === 1 ? "shop" : "shops"}` : "For tomorrow's shopping"} onBack={onClose} />
      <StaffPage>
        <div className="ks-card ks-lead" style={{ marginTop: 0 }}>{n ? "Count it each evening" : "Write it down once"}<small>{n ? "Then the list for tomorrow is right." : "Then this page tells you each evening what to buy and how much."}</small></div>
        {n === 0 && <div className="ks-first"><b>Nothing here yet</b><span>Start with the ten things you buy most, like rice and onions.</span></div>}
        {shops.map(([shop, list]) => <div key={shop} className="ks-things"><h2 className="ks-group">{shop}</h2><div className="ks-list">{list.map((t) => <Row key={t.item} sign="bag" title={t.item} sub={`In packs of ${t.pack} ${t.unit}`} onClick={() => setSheet(t)} />)}</div></div>)}
      </StaffPage>
      <div className="ks-foot"><Pair parts={n ? [{ icon: "plus", word: "Add one", onClick: () => setSheet("new") }, { mark: <Sign name="many" size={21} stroke={2} />, word: "Count the store", kind: "main", onClick: () => setCounting(true) }] : [{ icon: "plus", word: "Add the first one", kind: "main", onClick: () => setSheet("new") }]} /></div>
      {sheet && <ThingSheet kitchen={kitchen} a={a} reload={reload} was={sheet === "new" ? null : sheet} onClose={() => setSheet(null)} />}
      {counting && <CountPage kitchen={kitchen} a={a} reload={reload} onClose={() => setCounting(false)} />}
    </section>
  );
}

/** One thing: new, or the one that was tapped. A change keeps its name; what was counted and bought hangs on it. */
function ThingSheet({ kitchen, a, reload, was, onClose }: Page & { was: Thing | null; onClose: () => void }) {
  const [item, setItem] = useState(was?.item ?? ""), [pack, setPack] = useState(was ? String(was.pack) : "1"), [unit, setUnit] = useState(was?.unit ?? "kg"), [shop, setShop] = useState(was?.vendor ?? a.items.at(-1)?.vendor ?? a.shops[0] ?? "");
  const [busy, setBusy] = useState<"save" | "remove" | null>(null), [error, setError] = useState<string | null>(null);
  const go = async (what: "save" | "remove", f: () => Promise<string | null>) => { setBusy(what); setError(null); const no = await f(); if (no) { setBusy(null); setError(no); return; } await reload(); onClose(); };
  const save = () => { const same = was ? undefined : a.items.find((i) => i.item.toLowerCase() === item.trim().replace(/\s+/g, " ").toLowerCase()); if (same) setError(`${same.item} is on the list already.`); else void go("save", () => saveThing(getClient(), kitchen, { item, unit, pack, shop })); };
  return (
    <Sheet label={was?.item ?? "Add one"} onClose={() => { if (!busy) onClose(); }} parts={[was ? { mark: <Sign name="close" size={21} stroke={2} />, word: "Remove", busy: busy === "remove", onClick: () => void go("remove", () => removeThing(getClient(), kitchen, was.item)) } : { icon: "close", word: "Close", off: !!busy, onClick: onClose }, { icon: "check", word: "Save", kind: "main", busy: busy === "save", onClick: save }]}>
      <h2>{was?.item ?? "Add one"}</h2>
      <div className="ks-form">
        {!was && <Field label="What is it?" value={item} maxLength={40} autoComplete="off" onChange={(v) => { setError(null); setItem(v); }} />}
        <div className="af ks-pack"><Field label="One pack is" value={pack} inputMode="decimal" autoComplete="off" onChange={number(setPack)} /><Bar slim label="Weighed in" now={unit} parts={[["kg", "kg"], ["g", "g"], ["l", "l"], ["ml", "ml"], ["pc", "pc"]]} onPick={setUnit} /></div>
        <ShopField shops={a.shops} value={shop} onChange={(v) => { setError(null); setShop(v); }} />
      </div>
      <Says error={error} />
    </Sheet>
  );
}

function CountPage({ kitchen, a, reload, onClose }: Page & { onClose: () => void }) {
  const [now, setNow] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), date = new Date(a.now).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  useBackCloses(true, () => { if (!busy) onClose(); });
  const save = async () => { setBusy(true); setError(null); const no = await saveCount(getClient(), kitchen, a.items, now); if (no) { setBusy(false); setError(no); return; } await reload(); onClose(); };
  return (
    <section className="ui-page ks-left" role="dialog" aria-modal="true" aria-label="Count the store">
      <StaffTop title="Count the store" sub={`Today, ${date}`} onBack={onClose} />
      <StaffPage>
        <div className="ks-card ks-lead" style={{ marginTop: 0 }}>What is there now?<small>Nothing left? Leave it at 0.</small></div>
        {byShop(a.items).map(([shop, list]) => <div key={shop} className="ks-shop"><h2 className="ks-group">{shop}</h2><div className="ks-list">{list.map((t) => (
          <Row key={t.item} bare title={t.item} right={<label className="ks-have"><input aria-label={`${t.item}, in ${bigUnit(t.unit)}`} inputMode="decimal" autoComplete="off" value={now[t.item] ?? "0"} onFocus={(e) => e.target.select()} onChange={(e) => { setError(null); number((v) => setNow((x) => ({ ...x, [t.item]: v })))(e.target.value); }} /><span>{bigUnit(t.unit)}</span></label>} />
        ))}</div></div>)}
      </StaffPage>
      <div className="ks-foot">{error && <p role="alert" className="ui-field-error">{error}</p>}<Pair parts={[{ icon: "close", word: "Close", off: busy, onClick: onClose }, { icon: "check", word: "Save", kind: "main", busy, onClick: () => void save() }]} /></div>
    </section>
  );
}

function BoughtSheet({ kitchen, a, reload, thing, line, onClose }: Page & { thing: Thing; line: Line | null; onClose: () => void }) {
  const [amount, setAmount] = useState(line?.big ? String(line.big) : ""), [paid, setPaid] = useState(""), [shop, setShop] = useState(thing.vendor ?? a.shops[0] ?? ""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const save = async () => { setBusy(true); setError(null); const no = await saveBought(getClient(), kitchen, thing, { amount, paid, shop }); if (no) { setBusy(false); setError(no); return; } await reload(); onClose(); };
  return (
    <Sheet label={`Did you buy ${inside(thing.item)}?`} onClose={() => { if (!busy) onClose(); }} parts={[{ icon: "later", word: "Not yet", off: busy, onClick: onClose }, { icon: "check", word: "Bought", kind: "main", busy, onClick: () => void save() }]}>
      {thing.vendor && <div className="ks-over"><span>{thing.vendor}</span></div>}<h2>Did you buy {inside(thing.item)}?</h2>
      <div className="ks-form">
        <Two><Field label="Bought" value={amount} unit={bigUnit(thing.unit)} placeholder={bigUnit(thing.unit)} inputMode="decimal" autoComplete="off" onChange={number(setAmount)} /><Field label="Paid" placeholder="₹" inputMode="decimal" autoComplete="off" value={paid && `₹${paid}`} onChange={number(setPaid)} /></Two>
        <ShopField shops={a.shops} value={shop} onChange={(v) => { setError(null); setShop(v); }} />
      </div>
      <Says error={error} />
    </Sheet>
  );
}
