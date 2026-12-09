// GoServe design system (story D1, #160). Every screen is built from these. Look and spacing come from ui.css and the tokens.
import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type RefObject } from "react";
import "./ui.css";
import { bindSheetFit } from "./sheetFit";
import { lockupSettled, markNamed } from "../lib/start";

const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(" ");

export function Button({ variant = "primary", size, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost"; size?: "big" }) {
  return <button type="button" {...p} className={cx("ui-btn", variant === "ghost" && "ghost", size === "big" && "big", className)} />;
}

export function AppBar({ title, onBack, action }: { title: string; onBack?: () => void; action?: ReactNode }) {
  return (
    <header className="ui-appbar">
      {onBack && <button type="button" className="ui-back" aria-label="Back" onClick={onBack}>‹</button>}
      <h1>{title}</h1>
      {action}
    </header>
  );
}

/** Story #937 (board P1, option A): the one placeholder for a dish with no photo, a plate with a fork and a spoon in line style. No words; the box around it gives the grey when sold out. */
export function DishPlate({ size = 40, stroke = "var(--md-outline)", halo = false }: { size?: number; stroke?: string; halo?: boolean }) {
  const fork = "M8 10v9a3 3 0 0 0 3 3v16M11 10v9M14 10v9", spoon = "M42 10c-3 0-4 4-4 8s1 5 3 5v15";
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} fill="none" stroke={stroke} strokeWidth={halo ? 2.8 : 1.6} strokeLinecap="round" aria-hidden="true">
      {halo && <><circle cx="26" cy="24" r="13.5" fill="#fff" stroke="#fff" strokeWidth="4" /><path d={fork} stroke="#fff" strokeWidth="6" /><path d={spoon} stroke="#fff" strokeWidth="6" /></>}
      <circle cx="26" cy="24" r="12" /><circle cx="26" cy="24" r="6" /><path d={fork} /><path d={spoon} />
    </svg>
  );
}

export function Tile({ title, meta, price, image, veg, children }: { title: string; meta?: string; price?: string; image?: string; veg?: boolean; children?: ReactNode }) {
  return (
    <article className="ui-tile">
      {image ? <img src={image} alt="" loading="lazy" /> : <div className="ui-photo ui-ph" aria-hidden="true"><DishPlate /></div>}
      <div className="ui-tile-body">
        <h3>{veg !== undefined && <span className={cx("ui-dot", veg ? "veg" : "nonveg")} role="img" aria-label={veg ? "Veg" : "Non-veg"} />}{title}</h3>
        {meta && <p className="ui-meta">{meta}</p>}
        {price && <p className="ui-price">{price}</p>}
      </div>
      {children && <div className="ui-tile-act">{children}</div>}
    </article>
  );
}

export function Chip({ selected, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return <button type="button" {...p} className={cx("ui-chip", selected && "on")} aria-pressed={!!selected}>{children}</button>;
}

/** Story 1422 (design system N7, the joined bar; owner 13 Nov 2026): a choice of two or three as one row of joined parts, never pills. */
export function JoinedBar<T extends string>({ label, options, value, onPick }: { label: string; options: readonly T[]; value: T; onPick: (v: T) => void }) {
  return <div className="ui-bar" role="group" aria-label={label}>{options.map((o) => <button key={o} type="button" aria-pressed={value === o} onClick={() => onPick(o)}>{o}</button>)}</div>;
}
/** Story 1248 (design system F8, the clear cross; owner 13 Nov 2026): one small grey cross inside a search box, shown only with words.
 * A tap empties the box and keeps the focus (the keyboard stays open). It never closes anything. */
export function ClearCross({ show, onClear, input }: { show: boolean; onClear: () => void; input: RefObject<HTMLInputElement | null> }) {
  if (!show) return null;
  return (
    <button type="button" className="ui-clear-x" aria-label="Clear search" onPointerDown={(e) => e.preventDefault()} onClick={() => { onClear(); input.current?.focus(); }}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  );
}
export function Stepper({ label, value, onChange, min = 0, max = 20 }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="ui-step">
      <button type="button" aria-label={`Less ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <span role="status" aria-label={`Quantity of ${label}`}>{value}</span>
      <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

export function StickyBar({ children }: { children: ReactNode }) {
  return <div className="ui-sticky">{children}</div>;
}

export function Timeline({ steps, current, label, rows, right }: { steps: string[]; current: number; label?: string; rows?: number; right?: (string | null)[] }) {   // right (story 1507, board ST1): a short word at the end of each row, in the mono face
  // Story 1324 (boards PL6, PL4, PL7): with rows, only that many show, the step now in the middle (on top at the start, at the bottom at the end).
  // All the steps stay in the list and it slides up behind a fixed window, so a new status rolls in from below and the box never changes height.
  const start = rows ? Math.max(0, Math.min(current - Math.floor(rows / 2), steps.length - rows)) : 0;
  const list = (
    <ol className="ui-timeline" aria-label={label} style={rows ? { transform: `translateY(calc(${-start} * var(--gs-roll-row)))` } : undefined}>
      {steps.map((s, i) => (
        <li key={s} className={i < current ? "done" : i === current ? "now" : "next"} aria-current={i === current ? "step" : undefined}
          aria-hidden={rows && (i < start || i >= start + rows) ? true : undefined}>{s}{right?.[i] && <span className="mono">{right[i]}</span>}</li>
      ))}
    </ol>
  );
  return rows ? <div className="ui-roll" style={{ ["--gs-roll-rows" as string]: rows }}>{list}</div> : list;
}

// Stories #954 and #980: the overlay follows the visual viewport only while the keyboard is up (see sheetFit.ts).
export function useSheetFit() {
  const off = useRef<(() => void) | null>(null);
  return useCallback((el: HTMLElement | null) => {
    off.current?.();
    off.current = null;
    const vv = typeof window === "undefined" ? null : window.visualViewport;
    if (!el || !vv) return;
    off.current = bindSheetFit(el, vv, window);
  }, []);
}

export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const fit = useSheetFit();   // story #954: the overlay follows the visual viewport
  if (!open) return null;
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section className="ui-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ui-sheet-head"><h2>{title}</h2><button type="button" className="ui-link ui-sheet-close" onClick={onClose}>Close</button></div>
        {children}
      </section>
    </div>
  );
}

// Story #955: the one danger sheet. Remove kitchen, Clear everything and every later sheet that destroys something are this shape (boards D1 and D2, canvas row 2n).
// Title and a muted mono line, a round 44 px close, one sentence, a facts table, the word gate with its helper line, red first and asleep until the word matches, ghost to leave, one last line.
export type DangerFact = [label: string, text: string];
export type DangerProps = {
  title: string; kicker?: string; sentence: string; facts: DangerFact[]; word: string; value: string; onValue: (v: string) => void;
  confirmLabel: string; leaveLabel: string; after?: string; busy: boolean; error?: string | null; onConfirm: () => void; onClose: () => void; id?: string;
};
export function DangerSheet(p: DangerProps) {
  const fit = useSheetFit();   // story #954: the overlay follows the visual viewport
  const id = p.id ?? "danger-word";
  return (
    <div ref={fit} className="ui-sheet-back" onClick={p.onClose}>
      <section className="ui-sheet ui-danger" role="dialog" aria-modal="true" aria-label={p.title} onClick={(e) => e.stopPropagation()}>
        <div className="ui-danger-head">
          <div><h2>{p.title}</h2>{p.kicker && <span className="mono ui-danger-kicker">{p.kicker}</span>}</div>
          <button type="button" className="ui-btn ghost icon" aria-label="Close" onClick={p.onClose}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <p className="ui-danger-sentence">{p.sentence}</p>
        <div className="ui-danger-facts">
          {p.facts.map(([label, text]) => <div key={label} className="ui-danger-fact"><span className="mono">{label}</span><span>{text}</span></div>)}
        </div>
        <label className="ui-danger-label" htmlFor={id}>Type <span className="mono">{p.word}</span> to go on</label>
        <input id={id} className="ui-danger-input" type="text" autoCapitalize="characters" autoComplete="off" placeholder={p.word} aria-label={`Type ${p.word} to go on`} value={p.value} onChange={(e) => p.onValue(e.target.value)} />
        {p.error && <p role="alert" className="ui-note error">{p.error}</p>}
        <div className="ui-danger-acts">
          <div className="ui-row-pair">
            <button type="button" className="ui-btn big danger-fill" disabled={p.value !== p.word || p.busy} aria-disabled={p.value !== p.word || p.busy} onClick={p.onConfirm}>{p.confirmLabel}</button>
            <button type="button" className="ui-btn ghost big" onClick={p.onClose}>{p.leaveLabel}</button>
          </div>
        </div>
        {p.after && <p className="mono ui-danger-after">{p.after}</p>}
      </section>
    </div>
  );
}

export function Empty({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="ui-empty">
      <h2>{title}</h2>
      {hint && <p className="ui-meta">{hint}</p>}
      {children}
    </div>
  );
}

// Story 1999: the one waiting screen for a whole screen that has nothing to show yet (the owner's frame A, 6 Dec 2026): the pin in the centre and a thin
// line going round it, on the cream page, nothing else. A part of a screen that loads keeps the Skeleton below (owner's cut, same day).
export function Waiting({ of }: { of?: string }) {   // of: which wait it is, so a test can tell the menu's wait from the app's start
  return (
    <div className="ui-wait" role="status" aria-label="Loading" data-of={of}>
      <svg className="ui-wait-ring" width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
        <circle cx="66" cy="66" r="64" fill="none" stroke="var(--gs-sage)" strokeWidth="4" />
        <circle className="ui-wait-arc" cx="66" cy="66" r="64" fill="none" stroke="var(--gs-deep-green)" strokeWidth="4" strokeLinecap="round" strokeDasharray="113 402" />
      </svg>
      <svg className="ui-wait-pin" width="44" height="56" viewBox="0 0 72 92" aria-hidden="true">
        <path fill="var(--gs-deep-green)" fillRule="evenodd" d="M36 91C22 64 4 54 4 34a32 32 0 1 1 64 0c0 20-18 30-32 57ZM36 20a14 14 0 1 0 0 28a14 14 0 1 0 0-28Z" />
      </svg>
    </div>
  );
}

// Design review, SCREEN-001, cards CR-0001, CR-0003 and CR-0005 (owner, 9 Dec 2026): the customer app opens with the GoServe name, never the pin
// and ring (the ring is for waits inside the app). first: the first open of this phone; the name sits where the welcome shows it, so nothing moves when
// the welcome takes over and plays its intro (lib/intro.ts). On a later open the name is in the centre. leaving: it fades out as the next screen fades in.
// stalled: no answer for 4 s; the words and the button of the no-internet screen (story 1785) say so under the name and offer Try again.
export function StartScreen({ first, leaving, stalled, onRetry }: { first: boolean; leaving?: boolean; stalled?: boolean; onRetry?: () => void }) {
  const [named, setNamed] = useState(false);   // the name is a picture: it fades in once it is here
  useEffect(() => {
    let alive = true;
    void lockupSettled().then(() => { if (alive) { markNamed(); setNamed(true); } });
    return () => { alive = false; };
  }, []);
  const more = stalled && onRetry && (
    <div className="ui-start-more">
      <div role="alert">
        <p className="ui-offline-title">This is taking longer than usual.</p>
        <p className="ui-offline-line">Check your network, then try again.</p>
      </div>
      <button type="button" className="ui-btn ghost" onClick={onRetry}>Try again</button>
    </div>
  );
  const cls = cx("ui-start", first && "first", named && "named", leaving && "out");
  if (first) return (   // the welcome's own header box, so the name is in the same place on both
    <div className={cls} role="status" aria-label="Loading" data-of="start">
      <div className="ui-welcome">
        <header><div><Lockup /></div><div className="ui-zigzag" aria-hidden="true" /></header>
        {more}
      </div>
    </div>
  );
  return <div className={cls} role="status" aria-label="Loading" data-of="start"><Lockup />{more}</div>;
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="ui-skel" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => <span key={i} style={{ width: `${100 - i * 15}%` }} />)}
    </div>
  );
}

// The veg / non-veg mark of the Ink boards (story H10b, #193). Colour comes from the tokens.
export function VegMark({ veg, size = 12 }: { veg: boolean; size?: number }) {
  const c = veg ? "var(--gs-veg)" : "var(--gs-nonveg)";
  return (
    <svg className="ui-mark" role="img" aria-label={veg ? "Veg" : "Non-veg"} width={size} height={size} viewBox="0 0 12 12">
      <rect x="0.75" y="0.75" width="10.5" height="10.5" fill="none" stroke={c} strokeWidth="1.5" />
      {veg ? <circle cx="6" cy="6" r="3" fill={c} /> : <path d="M6 2.5 9.5 9h-7z" fill={c} />}
    </svg>
  );
}

const TAB_ICONS = {
  menu: <><path d="M5 3h14v18l-2-1.5L15 21l-2-1.5L11 21l-2-1.5L7 21l-2-1.5z" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  home: <><path d="M4 11l8-7 8 7" /><path d="M6 10v10h12V10" /><path d="M10 20v-6h4v6" /></>,
  settings: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
  orders: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  you: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>,
  job: <><circle cx="6" cy="17" r="3" /><circle cx="18" cy="17" r="3" /><path d="M6 17l4-8h5l3 8M10 9l-2-4h3" /></>,
  today: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></>,
  me: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>,
  new: <><path d="M4 4h16v16H4z" /><path d="M8 9h8M8 13h5" /></>,
  cooking: <><path d="M4 11h16v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z" /><path d="M9 4v3M12 3v4M15 4v3" /></>,
  kitchen: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></>,
  city: <><path d="M3 21h18M5 21V8l4-3v16M9 21V11h6v10M15 21V5l4 3v13" /></>,
  numbers: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  sim: <><circle cx="12" cy="12" r="9" /><path d="M10 8l6 4-6 4z" /></>,
};
export type TabIcon = keyof typeof TAB_ICONS;
// Bottom tabs of the rider and kitchen apps (story H11, #194): the visible word is the accessible name.
export function Tabs<K extends string>({ current, tabs, onPick }: { current: K; tabs: { key: K; label: string; icon: TabIcon; name?: string; badge?: number }[]; onPick: (k: K) => void }) {
  return (
    <nav className="ui-tabs" aria-label="Main">
      {tabs.map((t) => (
        <button key={t.key} type="button" className={cx("ui-tab", current === t.key && "on")} aria-label={t.name} aria-current={current === t.key ? "page" : undefined} onClick={() => onPick(t.key)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{TAB_ICONS[t.icon]}</svg>{t.label}
          {t.badge ? <span className="ui-tab-badge" aria-label={`${t.badge} new`}>{t.badge}</span> : null}
        </button>
      ))}
    </nav>
  );
}
// Bottom tabs of the customer app (story #975, board C1-HomeTop): Delivery and History. The profile sits behind the circle at the top of the home screen.
export const CUSTOMER_TABS: { key: "menu" | "orders"; label: string; icon: TabIcon; name: string }[] = [
  { key: "menu", label: "Delivery", icon: "home", name: "Delivery" },
  { key: "orders", label: "History", icon: "orders", name: "History" },
];
export function TabBar({ current, onMenu, onOrders }: { current: "menu" | "orders"; onMenu: () => void; onOrders: () => void }) {
  const go = { menu: onMenu, orders: onOrders };
  return <Tabs current={current} onPick={(k) => go[k]()} tabs={CUSTOMER_TABS} />;
}

// Story #1949: the one logo of every app, GoServe as one word with the pin after it (1477 x 246). Night swaps the file in ui.css.
export function Lockup() {
  return <img className="ui-logo ui-lockup" src="/brand/lockup-day.png" alt="GoServe" width="1477" height="246" />;
}

// The landing of the staff apps on the Ink boards R1, R2, K1, K2, A1, A2 (story H12): lockup, zigzag, a kicker, one slip, a footer line.
export function StaffLanding({ kicker, app, right, label, error, children }: { kicker: string; app: string; right: string; label: string; error?: string | null; children: ReactNode }) {
  return (
    <section className="ui-landing ui-staff">
      <header className="ui-landing-head">
        <h1><Lockup /></h1>
        <div className="ui-zigzag" aria-hidden="true" />
        <p className="ui-kicker">{kicker}</p>
      </header>
      <div className="ui-slip" role="group" aria-label={label}>
        <div className="ui-slip-body">
          <div className="ui-slip-head"><span>{app}</span><span>{right}</span></div>
          {children}
          {error && <p role="alert" className="ui-field-error">{error}</p>}
        </div>
      </div>
    </section>
  );
}

// Story #1276 (board K5-NoteBand): the customer's note for the kitchen, a filled band that wraps and is never cut. Spans, so it can sit inside a button.
export function NoteBand({ text }: { text: string }) {
  return <span className="ui-noteband"><span className="ui-noteband-label">Customer says</span><span className="ui-noteband-text">{text}</span></span>;
}

// Story 1324 (boards PL3, PL4; owner rule 11): white paper torn at the top only. 25 whole teeth in the paper's colour with the slip's hairline, stretched to the
// slip's width so no tooth is cut. It sits right above a `ui-slip` (which then drops its straight top); the bottom stays straight.
const TEETH = Array.from({ length: 25 }, (_, i) => `${i * 14},10 ${i * 14 + 7},0`).join(" ") + " 350,10";
export function TornTop() {
  return (
    <svg className="ui-torn-top" aria-hidden="true" viewBox="0 0 350 10" preserveAspectRatio="none">
      <polygon points={`${TEETH} 0,10`} />
      <polyline points={TEETH} />
    </svg>
  );
}
