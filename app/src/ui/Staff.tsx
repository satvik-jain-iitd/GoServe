// The parts the staff apps share (CR-0105 and after): the top, a paper slip, the empty page with its round sign, a row of a list, three answers in one bar. The measures are the approved drawings'.
import type { ReactNode } from "react";
import type { OrderLine } from "../lib/kitchen";
import { TornTop } from "./index";
import "./staff.css";

const D = {
  bell: <path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500a2 2 0 0 0 4 0" />,
  flame: <path d="M12 3c1 4 5.500 5.500 5.500 10.500a5.500 5.500 0 0 1-11 0C6.500 11 8 9.500 9 8c.5 1.500 1.200 2 2 2.200C11.500 8 11 5.500 12 3z" />,
  cam: <><path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z" /><circle cx="12" cy="13" r="3.500" /></>,
  key: <><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M8 9.500h.01M12 9.500h.01M16 9.500h.01M8 14.500h8" /></>,
  sound: <><path d="M5 9.500v5h3.500L13 18.500v-13L8.500 9.500z" /><path d="M16 9a4.500 4.500 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11" /></>,
  bill: <><rect x="3" y="6.500" width="18" height="11" rx="1.500" /><circle cx="12" cy="12" r="2.600" /><path d="M6 9.500v5M18 9.500v5" /></>,
  star: <path d="M12 3.500l2.700 5.500 6 .9-4.300 4.200 1 6L12 17.300 6.600 20.100l1-6L3.300 9.900l6-.9z" />,
  gone: <><path d="M4 4l16 16M7 7.500C5.500 9 4.500 11 4.500 13a7.500 7.500 0 0 0 12.500 5.500" /><path d="M9 5.500A7.500 7.500 0 0 1 19.500 13c0 1-.2 2-.6 2.900" /></>,
  many: <path d="M5 7h14M5 12h14M5 17h14" />,
  plug: <path d="M9 4v5M15 4v5M6.500 9h11v3a5.500 5.500 0 0 1-11 0zM12 17.500V21" />,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7.500V12l3 2" /></>,
  people: <><circle cx="9" cy="9" r="3" /><path d="M3.500 19c0-3 2.500-5 5.500-5s5.500 2 5.500 5M15.500 6.500a3 3 0 0 1 0 5.500M17 14.500c2 .6 3.500 2.300 3.500 4.500" /></>,
  pen: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></>,
  chat: <path d="M4 5.500h16v11H10l-4.500 3.500v-3.500H4z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  retry: <><path d="M19.500 13a7.500 7.500 0 1 1-2-6.500L20 9" /><path d="M20 4v5h-5" /></>,
};
export type StaffSign = keyof typeof D;
export const Sign = ({ name, size = 24, stroke = 1.9 }: { name: StaffSign; size?: number; stroke?: number }) => <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">{D[name]}</svg>;

export function StaffTop({ title, sub, state, onBack }: { title: string; sub?: string; state?: { word: string; on: boolean } | null; onBack?: () => void }) {
  return (
    <header className={onBack ? "ks-top sub" : "ks-top"}>
      {onBack && <button type="button" className="ks-back" aria-label="Back" onClick={onBack}><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg></button>}
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {state && <span className={state.on ? "ks-state" : "ks-state off"}><i aria-hidden="true" />{state.word}</span>}
    </header>
  );
}
/** What scrolls under the top; its first card stands on the lower half of the colour. */
export const StaffPage = ({ children, className, cue }: { children: ReactNode; className?: string; cue?: string }) => <div className={`ui-scroll ks${className ? ` ${className}` : ""}`} data-cue={cue}><div className="ks-under" aria-hidden="true" />{children}</div>;

export function Quiet({ sign, title, children, act }: { sign: StaffSign; title: string; children: ReactNode; act?: ReactNode }) {
  return <div className="ks-quiet"><i aria-hidden="true"><Sign name={sign} size={42} stroke={1.8} /></i><h2>{title}</h2><p>{children}</p>{act}</div>;
}

/** An order as a paper slip: white in Night too. late: the time is walnut. part: how much of the cooking time is over (0 to 1). */
export function Slip({ no, time, small, late, part, stamp, items, note, bad, rider, error, children, label, id }: {
  no: string; time?: string | null; small?: string; late?: boolean; part?: number | null; stamp?: string; items: OrderLine[]; note?: string | null; bad?: boolean; rider?: ReactNode; error?: string | null; children?: ReactNode; label: string; id?: string;
}) {
  return (
    <section className="ui-slip ks-slip" data-theme="day" aria-label={label} id={id}>
      <TornTop />
      <div className="ks-in">
        <div className="ks-line"><span>No. {no}</span>{time && <b className={late ? "late" : undefined}>{time}{small && <small>{small}</small>}</b>}</div>
        {stamp && <div className="ks-stamp"><span className="ui-stamp small cancelled">{stamp}</span></div>}
        {part != null && <div className={late ? "ks-bar late" : "ks-bar"} aria-hidden="true"><i style={{ width: `${Math.round(Math.min(1, Math.max(0, part)) * 100)}%` }} /></div>}
        {items.map((i) => <div key={i.menu_item_id} className="ks-dish"><b>{i.qty}</b><span>{i.name}</span></div>)}
        {note && <p className={bad ? "ks-note bad" : "ks-note"}><Sign name={bad ? "close" : "chat"} size={22} stroke={2} /><span>{note}</span></p>}
        {rider}
      </div>
      {error && <p role="alert" className="ks-err">{error}</p>}
      {children}
    </section>
  );
}

export function Row({ sign, image, title, sub, out, right, onClick, label }: { sign?: StaffSign; image?: string | null; title: string; sub?: string; out?: boolean; right?: ReactNode; onClick?: () => void; label?: string }) {
  const inner = <>{image ? <img src={image} alt="" loading="lazy" /> : <span className="pi" aria-hidden="true">{sign && <Sign name={sign} />}</span>}<span className="w"><b>{title}</b>{sub && <small>{sub}</small>}</span>{right ?? (onClick && <i aria-hidden="true">›</i>)}</>;
  const c = out ? "ks-row out" : "ks-row";
  return onClick ? <button type="button" className={c} aria-label={label} onClick={onClick}>{inner}</button> : <div className={c}>{inner}</div>;
}

export function Three<K extends string>({ now, parts, label, onPick, busy }: { now: K; parts: [K, string][]; label: string; onPick: (k: K) => void; busy?: boolean }) {
  return <div className="ks-three" role="group" aria-label={label}>{parts.map(([k, w]) => <button key={k} type="button" aria-pressed={k === now} disabled={busy} onClick={() => { if (k !== now) onPick(k); }}>{w}</button>)}</div>;
}
