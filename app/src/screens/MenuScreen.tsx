// The menu of the Ink v3 boards 02, 02a, 02b, 02c and 03 (story H10b, #193): header, greeting, thali hero, sections, filter sheet, dish sheet.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useBackCloses } from "../lib/back";
import { categoryKey, filterDishes } from "../lib/browse";
import { filterSectionsOf, sectionsOf, thalisOf } from "../lib/home";
import type { KitchenFood } from "../lib/kitchenPage";
import { creditLicence, creditLine, type Dish } from "../lib/menu";
import { formatRupees } from "../lib/money";
import { OfflineEmpty } from "./OfflineEmpty";
import { ClearCross, DishPlate, Empty, Stepper, TabBar, VegMark, useSheetFit } from "../ui";
import { Icon } from "../ui/icons";
import { Pair } from "../ui/Pair";
import { Reel, type Slide } from "../ui/Reel";
import { foodUrl } from "../ui/Ask";

type Props = {
  dishes: Dish[] | null; fromCache: boolean; slow?: boolean; error: string | null; onRetry: () => void;
  pin: string | null; kitchenName: string; name: string; closed: { main: string; sub: string } | null; closedNote?: string | null; greetNote?: string | null;   // story 1162: the kitchen closed under a bill, which was cleared. greetNote (story 1540): one short line in place of the greeting, so nothing on the menu moves
  tellMe: "idle" | "busy" | "done"; tellMeError: string | null; onTellMe: () => void;   // #718: ask for one push when the closed kitchen opens
  qty: Record<string, number>; cartCount: number; cartTotal: number;
  onAdd: (id: string) => void; onChange: (id: string, delta: number) => void; onOpenCart: () => void;
  onChangePin: () => void; onOrders: () => void;
  open?: string; onOpened?: () => void;   // an alert's dish that is back: its sheet opens when the menu is there
  capsule?: ReactNode;   // story 1895: the live-order capsule, just above the tabs and the cart bar
  address: string; label: string; photo: string | null; onProfile: () => void;   // story #975: the top area and the circle
  wishes?: string[]; wishError?: { id: string; line: string } | null; onWish?: (id: string, on: boolean) => void;   // CR-0174: Tell me when a sold-out dish is back
  todayPhoto?: string | null; banner?: Slide[] | null;   // CR-0074: today's real photo from the kitchen that serves the customer, then the common set from Admin, Menu banner photos
  top?: string | null;   // the dish most people ordered here (CR-0053), or null while there are too few orders to say so
  food?: KitchenFood | null; onAboutFood?: () => void;   // CR-0187: who cooks it and under which licence
};
// The common banner set until the admin has made one: the four photos that ship with the app.
const BANNER: Slide[] = (["tadka", "roti", "dal", "tray"] as const).map((f) => ({ src: foodUrl(f), line: "", under: "" }));

const Bell = () => <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500a2 2 0 0 0 4 0" /></svg>;
const FunnelIcon = () => <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4z" /></svg>;

// Story #1134: the menu appears in one go. The loading state stays until the data and the photos of the first screenful are decoded (or 1.2 s have passed: then the plate fills
// each slot that is still waiting and the photo comes into the same fixed box later). A wait under 300 ms shows no loading state at all.
const FIRST_VIEW = 6, CAP_MS = 1200, SKELETON_AFTER_MS = 300;
const decoded = new Set<string>();   // photos already decoded in this page: shown at once, whatever screen asks for them
function preload(url: string): Promise<void> {
  if (decoded.has(url)) return Promise.resolve();
  return new Promise((done) => {
    const img = new Image();
    img.src = url;
    (typeof img.decode === "function" ? img.decode() : new Promise<void>((r) => { img.onload = () => r(); img.onerror = () => r(); })).then(() => { decoded.add(url); }, () => undefined).finally(done);
  });
}
function useFirstView(loaded: boolean, urls: string[]): { ready: boolean; late: boolean } {
  const key = urls.join("|");
  const [settled, setSettled] = useState<string | null>(null);
  const was = useRef(false);   // once the first view has shown, a filter or a new answer never hides it again
  useEffect(() => {
    if (!loaded || was.current) return;
    let alive = true;
    const cap = setTimeout(() => { if (alive) setSettled(key); }, CAP_MS);
    void Promise.all(urls.map(preload)).then(() => { if (alive) setSettled(key); });
    return () => { alive = false; clearTimeout(cap); };
  }, [loaded, key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ready = loaded && (was.current || urls.length === 0 || settled === key || urls.every((u) => decoded.has(u)));
  if (ready) was.current = true;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (ready) { setLate(false); return; }
    const t = setTimeout(() => setLate(true), SKELETON_AFTER_MS);
    return () => clearTimeout(t);
  }, [ready]);
  return { ready, late };
}

export function MenuScreen(p: Props) {
  const [vegOnly, setVegOnly] = useState(false);
  const [cats, setCats] = useState<string[]>([]);   // story #972: the ticked categories; none ticked is all
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [photoBad, setPhotoBad] = useState(false);   // story #975: a photo that cannot load leaves the first letter, never a broken picture
  const [filterOpen, setFilterOpen] = useState(false);
  const [dish, setDish] = useState<Dish | null>(null);
  const { open, onOpened } = p;
  useEffect(() => { if (!open || !p.dishes) return; const d = p.dishes.find((x) => x.id === open && x.available !== false); if (d) setDish(d); onOpened?.(); }, [open, p.dishes]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (p.closed !== null) setDish(null); }, [p.closed !== null]);   // eslint-disable-line react-hooks/exhaustive-deps -- story #1162: a closing kitchen closes the dish sheet
  const where = p.address.trim() || (p.pin ? `Pin code ${p.pin}` : "Choose where to deliver");   // story #975: the one saved address until the saved list (#976) lands
  const initial = p.name.trim().charAt(0).toUpperCase();
  const all = p.dishes ?? [];
  const shown = filterDishes(all, { vegOnly, query, categories: cats });
  const thali = thalisOf(shown.filter((d) => d.available !== false));   // a sold-out thali is not today's thali
  const sections = sectionsOf(shown);
  const rank = new Map(sections.flatMap((s) => s.dishes).map((d, i) => [d.id, i] as const));   // story #921: the first two photos load at once, the rest when they near the screen
  const firstUrls = (() => {   // the photos of the first screenful, in the order they are drawn: today's thali cards, then the first rows
    const seen = new Set<string>();
    for (const d of [thali.veg, thali.nonveg, ...sections.flatMap((x) => x.dishes).slice(0, FIRST_VIEW)]) if (d?.image_url) seen.add(d.image_url);
    return [...seen];
  })();
  const view = useFirstView(p.dishes !== null, firstUrls);
  const closed = p.closed !== null;
  const empty = p.dishes !== null && all.length === 0 && !p.error;   // story 891, board M7: the server answered and the kitchen has no dishes yet
  const plain = query.trim() === "" && cats.length === 0;   // the whole menu: today's thali stands under the banner; a search or a filter shows every match as a row
  // A closed kitchen has no banner and no thali on top, so its thali stands after the other rows: the whole menu can still be read (CR-0084).
  const every = filterSectionsOf(shown), isThali = (x: { dishes: Dish[] }) => x.dishes.some((d) => d.id === thali.veg?.id || d.id === thali.nonveg?.id);
  const rowsOf = closed ? [...every.filter((x) => !isThali(x)), ...every.filter(isThali)] : plain ? sections : every;
  // CR-0053: Add is a round + on the photo's corner; with a count it turns into the counter, and at 0 back into the +. A closed kitchen shows no Add at all (story #1160).
  const add = (d: Dish) => (closed ? null : <button type="button" className="ui-add" aria-label={`Add ${d.name}`} onClick={() => p.onAdd(d.id)}><Icon name="plus" size={20} stroke={2.8} /></button>);
  if (p.dishes === null && p.error) return <OfflineEmpty onRetry={p.onRetry} />;   // story #637, board M6: nothing saved and no connection
  const control = (d: Dish) => d.available === false ? <span className="ui-stamp placed small" aria-label="Sold out for today">Sold out</span>
    : (p.qty[d.id] ?? 0) > 0 && !closed ? <Stepper label={d.name} value={p.qty[d.id]} onChange={(n) => p.onChange(d.id, n - p.qty[d.id])} /> : add(d);
  const slides: Slide[] = [...(p.todayPhoto ? [{ src: p.todayPhoto, line: "", under: "" }] : []), ...(p.banner?.length ? p.banner : BANNER)].slice(0, 6);
  const told = p.closedNote ?? p.greetNote ?? (p.fromCache ? (p.slow ? "GoServe is slow right now. Showing the menu you saw last." : "No connection. Showing the menu you saw last.") : null);
  const soon = view.ready && empty;
  const dock = soon ? (p.tellMe === "done" ? <p role="status" className="ui-dock-line">We will tell you when the menu is ready.</p>
      : <Pair label="The menu is on its way" parts={[{ icon: "pin", word: "Change", say: "Change location", onClick: p.onChangePin }, { icon: "bell", word: "Tell me", say: "Tell me when the menu is ready", kind: "main", busy: p.tellMe === "busy", onClick: p.onTellMe }]} />)
    : closed ? (p.tellMe === "done" ? <p role="status" className="ui-dock-line">We will tell you when it opens.</p> : <Pair label="The kitchen is closed" parts={[{ icon: "bell", word: "Tell me when it opens", kind: "main", busy: p.tellMe === "busy", onClick: p.onTellMe }]} />) : null;
  return (
    <>
      <header className={(closed || soon || plain) && !told ? "ui-top" : "ui-top round"}>
        <button type="button" className="ui-where" title="Change the delivery address" onClick={p.onChangePin}>
          <span className="ui-where-label"><svg className="ui-pin-svg" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>{p.label}<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg></span>
          <span className="ui-where-line">{where}</span>
        </button>
        <button type="button" className="ui-circle" aria-label="You: your details, alerts and account" onClick={p.onProfile}>
          {p.photo && !photoBad ? <img src={p.photo} alt="" width={36} height={36} referrerPolicy="no-referrer" onError={() => setPhotoBad(true)} /> : initial || <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>}
        </button>
        <div className="ui-top-search">
          <div className="ui-search-box">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input ref={searchRef} type="search" aria-label="Search dishes" placeholder="Search dishes" value={query} onChange={(e) => setQuery(e.target.value)} />
            <ClearCross show={query !== ""} onClear={() => setQuery("")} input={searchRef} />
            <button type="button" className="ui-search-filter" aria-label="Filter the menu" onClick={() => setFilterOpen(true)}><FunnelIcon /></button>
          </div>
          <label htmlFor="veg-top" className="ui-veg-top"><span className="mono">Veg</span><input id="veg-top" className="ui-switch small" type="checkbox" role="switch" aria-label="Veg only, whole menu" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} /></label>
        </div>
      </header>
      <div className={p.capsule ? "ui-scroll capsule-room" : "ui-scroll"} aria-busy={!view.ready && !p.error ? true : undefined} aria-label={!view.ready && !p.error ? "Loading the menu" : undefined}>
        {told && <div className={closed || soon || plain ? "ui-told-band on" : "ui-told-band"}><p role="status" className="ui-yellow">{told}</p></div>}
        {(closed || soon || plain) && <div className={`ui-under menu${closed || soon ? " card" : !view.ready ? " wait" : ""}`} aria-hidden="true" data-open-top="" />}
        {(closed || soon) && (
          <div className="ui-state">
            <span className="ui-stamp placed small">{soon ? "Soon" : "Closed"}</span>
            <div><p>{soon ? "The menu is on its way" : p.closed?.main}</p><span>{soon ? "The kitchen is still adding its dishes." : p.closed?.sub}</span></div>
          </div>
        )}
        {!view.ready && !p.error && (view.late ? <Shapes /> : null)}
        {view.ready && !closed && !empty && plain && <Banner slides={slides} today={!!p.todayPhoto} />}
        {view.ready && plain && !closed && [thali.veg, thali.nonveg].map((d) => d && (
          <section key={d.id} className="ui-thali-row" aria-label="Today's thali">
            <div><h3>{d.veg !== undefined && <VegMark veg={d.veg} />}{d.name}</h3><p className="ui-price">{formatRupees(d.price_paise)}</p></div>
            {control(d)}
          </section>
        ))}
        {p.dishes !== null && all.length > 0 && shown.length === 0 && <div className="ui-pad"><Empty title="Nothing matches" hint="Try another word or clear the filters." /></div>}
        {(view.ready ? rowsOf : []).map((s) => (
          <div key={s.id}>
            <div className="ui-section"><h2 id={s.id}>{s.title}</h2></div>
            <div className={closed ? "ui-list closed-grey" : "ui-list"}>
              {s.dishes.map((d) => (
                <article key={d.id} className={d.available === false ? "ui-tile sold" : "ui-tile"}>
                  <button type="button" className="ui-photo-btn" aria-label={`${d.name} details`} onClick={() => setDish(d)}>
                    <Photo src={d.image_url} cls="ui-photo" lazy={(rank.get(d.id) ?? 9) >= 2} box={132} gate={(rank.get(d.id) ?? 9) < FIRST_VIEW} />
                  </button>
                  <div className="ui-tile-body">
                    {p.top === d.id && <span className="ui-most">Most ordered</span>}
                    <h3>{d.veg !== undefined && <VegMark veg={d.veg} />}{d.name}</h3>
                    {d.description && <p className="ui-meta">{d.description}</p>}
                    <p className="ui-price">{formatRupees(d.price_paise)}</p>
                    {d.available === false && p.onWish && (p.wishes?.includes(d.id)
                      ? <p className="ui-wish told" role="status"><span>We will tell you.</span><button type="button" aria-label={`Remove: do not tell me about ${d.name}`} onClick={() => p.onWish!(d.id, false)}>Remove</button></p>
                      : <p className="ui-wish"><Bell /><button type="button" aria-label={`Tell me when it is back: ${d.name}`} onClick={() => p.onWish!(d.id, true)}>Tell me when it is back</button></p>)}
                    {p.wishError?.id === d.id && <p role="alert" className="ui-field-error">{p.wishError.line}</p>}
                  </div>
                  {control(d)}
                </article>
              ))}
            </div>
          </div>
        ))}
        {view.ready && plain && p.food?.fssai && shown.length > 0 && (
          <p className="ui-cooked">{`Cooked at ${p.food.name} · FSSAI ${p.food.fssai}`}<button type="button" className="ui-link" onClick={p.onAboutFood}>About your food ›</button></p>
        )}
      </div>
      {p.capsule}   {/* story 1895: a zero-height slot, so the capsule floats 12 px above the cart bar when it shows, else above the tabs */}
      {dock && <div className="ui-dock">{p.tellMeError && <p role="alert" className="ui-ask-line">{p.tellMeError}</p>}{dock}</div>}
      {p.cartCount > 0 && !closed && !soon && (   // CR-0072: the count and the amount stand above the button, never inside it
        <div className="ui-dock ui-cart">
          <p className="mono" id="cart-line">{`${p.cartCount} ${p.cartCount === 1 ? "item" : "items"} · ${formatRupees(p.cartTotal)}`}</p>
          <button type="button" className="ui-btn big" aria-label={`${p.cartCount} ${p.cartCount === 1 ? "item" : "items"}, ${formatRupees(p.cartTotal)}. View bill`} onClick={p.onOpenCart}>View bill ›</button>
        </div>
      )}
      <TabBar current="menu" onMenu={() => undefined} onOrders={p.onOrders} />
      {filterOpen && (
        <FilterSheet count={shown.length} total={all.length} vegOnly={vegOnly} onVeg={setVegOnly}
          sections={filterSectionsOf(all)} ticked={cats} onTick={(k, on) => setCats((cur) => (on ? [...cur, k] : cur.filter((x) => x !== k)))} onClear={() => setCats([])} onClose={() => setFilterOpen(false)} />
      )}
      {dish && <DishSheet dish={dish} closed={closed} onAdd={(n) => { for (let i = 0; i < n; i++) p.onAdd(dish.id); setDish(null); }} onClose={() => setDish(null)} />}
    </>
  );
}

// A photo that is missing or cannot load shows the plate, never the browser's broken-image mark (story #637).
function Photo({ src, cls, alt = "", lazy, box, gate }: { src: string | null; cls?: string; alt?: string; lazy?: boolean; box?: number; gate?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [ok, setOk] = useState(() => !gate || !src || decoded.has(src));   // story #1134: a first-view photo is drawn when decoded; until then (after the 1.2 s cap) the plate holds its box
  useEffect(() => {
    if (ok || !src) return;
    let alive = true;
    void preload(src).then(() => { if (alive) setOk(true); });
    return () => { alive = false; };
  }, [ok, src]);
  if (!src || failed || !ok) {
    return (
      <span className={`${cls ?? ""} ui-ph`} aria-hidden="true">
        <DishPlate size={cls === undefined || cls === "ui-dish-photo" ? 72 : 40} />
      </span>
    );
  }
  return <img className={cls} src={src} alt={alt} loading={lazy === undefined ? undefined : lazy ? "lazy" : "eager"} decoding={box ? "async" : undefined} width={box} height={box} onError={() => setFailed(true)} />;
}

// CR-0084, CR-0149: grey shapes stand where the photo, the names and the pictures will be. The address and the search work already.
function Shapes() {
  return (
    <div className="ui-shapes" role="status" aria-label="Loading the menu">
      <i className="photo" /><i className="name" />
      {[0, 1, 2, 3].map((k) => <div key={k}><span><i /><i /><i /><i /></span><i className="pic" /></div>)}
    </div>
  );
}

// CR-0053, CR-0074: the moving banner. The first photo is today's own from the kitchen, marked Today; Admin's set always plays after it.
function Banner({ slides, today }: { slides: Slide[]; today: boolean }) {
  return <section className="ui-banner" aria-label="From our kitchen"><Reel slides={slides} mark={today ? "Today" : undefined} /></section>;
}

function Modal({ label, onClose, children, cls }: { label: string; onClose: () => void; children: React.ReactNode; cls?: string }) {
  const fit = useSheetFit();   // story #954: the overlay follows the visual viewport
  useBackCloses(true, onClose);   // story 1396: the phone's Back closes the sheet
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label={label} className={`ui-sheet${cls ? ` ${cls}` : ""}`} onClick={(e) => e.stopPropagation()}>{children}</section>
    </div>
  );
}

// Story #972, board F1-Filter: a checkbox per category (multi-select, none ticked is all), the veg switch for the whole menu, the count of what matches, Show dishes.
function FilterSheet({ count, total, vegOnly, onVeg, sections, ticked, onTick, onClear, onClose }: { count: number; total: number; vegOnly: boolean; onVeg: (v: boolean) => void; sections: { id: string; title: string; dishes: Dish[] }[]; ticked: string[]; onTick: (key: string, on: boolean) => void; onClear: () => void; onClose: () => void }) {
  return (
    <Modal label="Filter" onClose={onClose}>
      <div className="ui-sheet-head"><h2>Filter</h2><span className="mono ui-count">{count} of {total} dishes</span></div>
      <div className="ui-switch-row">
        <label htmlFor="veg" className="ui-switch-label">Veg only <span className="mono ui-switch-note">· whole menu, thali too</span></label>
        <input id="veg" className="ui-switch" type="checkbox" role="switch" checked={vegOnly} onChange={(e) => onVeg(e.target.checked)} />
      </div>
      <div role="group" aria-label="Categories" className="ui-cats">
        {sections.map((s) => {
          const key = categoryKey(s.dishes[0]);
          const on = ticked.includes(key);
          return (
            <label key={s.id} htmlFor={`cat-${s.id}`} className="ui-row ui-cat-row">
              <input id={`cat-${s.id}`} type="checkbox" checked={on} onChange={(e) => onTick(key, e.target.checked)} />
              <span className={on ? "on" : ""}>{s.title}</span><span className="mono ui-count">{s.dishes.length}</span>
            </label>
          );
        })}
      </div>
      <Pair label="Filter" parts={[{ icon: "close", word: "Clear", say: "Clear the filters", off: ticked.length === 0 && !vegOnly, onClick: () => { onClear(); onVeg(false); } }, { icon: "check", word: "Show dishes", kind: "main", onClick: onClose }]} />
    </Modal>
  );
}

function DishSheet({ dish, closed, onAdd, onClose }: { dish: Dish; closed: boolean; onAdd: (n: number) => void; onClose: () => void }) {
  const [n, setN] = useState(1);
  return (
    <Modal label={dish.name} onClose={onClose} cls="ui-dish">
      <div className="ui-dish-top"><Photo src={dish.image_url} cls="ui-dish-photo" /><button type="button" className="ui-dish-x" aria-label="Close" onClick={onClose}><Icon name="close" stroke={2.2} /></button></div>
      <div className="ui-dish-body">
        <div className="ui-dish-head"><h2>{dish.veg !== undefined && <VegMark veg={dish.veg} size={14} />}{dish.name}</h2><span className="ui-dish-price">{formatRupees(dish.price_paise * n)}</span></div>
        <p className="ui-kicker">{dish.veg === undefined ? "" : dish.veg ? "Veg" : "Non-veg"}{dish.category ? ` · ${dish.category}` : ""}</p>
        {dish.description && <p className="ui-dish-words">{dish.description}</p>}
        {dish.image_credit && <CreditLine credit={dish.image_credit} />}
        {closed || dish.available === false ? <p role="status" className="ui-dock-line">{dish.available === false ? "Sold out for today" : "Ordering starts when the kitchen opens"}</p> : (
          <div className="ui-pair ui-dish-bar" role="group" aria-label={`How many ${dish.name}`}>   {/* CR-0085: the counter and Add are one bar, half and half */}
            <span className="ui-count-half"><button type="button" aria-label={`Less ${dish.name}`} aria-disabled={n <= 1 || undefined} onClick={() => setN((v) => Math.max(1, v - 1))}>−</button><output aria-label={`Quantity of ${dish.name}`}>{n}</output><button type="button" aria-label={`More ${dish.name}`} aria-disabled={n >= 20 || undefined} onClick={() => setN((v) => Math.min(20, v + 1))}>+</button></span>
            <button type="button" className="main" onClick={() => onAdd(n)}><Icon name="bag" /><span>Add</span></button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function CreditLine({ credit }: { credit: string }) {
  const lic = creditLicence(credit);
  if (!lic) return <p className="ui-meta">{creditLine(credit)}</p>;
  return <p className="ui-meta">Photo: {lic.before}<a href={lic.href} target="_blank" rel="noopener noreferrer">{lic.label}</a></p>;
}
