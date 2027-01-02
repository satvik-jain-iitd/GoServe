// The parts the staff apps share (CR-0105 and after): the top, a paper slip, the empty page with its round sign, a row of a list, three answers in one bar. The measures are the approved drawings'.
import type { ReactNode } from "react";
import type { OrderLine } from "../lib/kitchen";
import { reloadPage } from "../lib/back";
import { TornTop, VegMark } from "./index";
import { Pair } from "./Pair";
import "./staff.css";

const D = {
  bell: <path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500a2 2 0 0 0 4 0" />,
  flame: <path d="M12 3c1 4 5.500 5.500 5.500 10.500a5.500 5.500 0 0 1-11 0C6.500 11 8 9.500 9 8c.5 1.500 1.200 2 2 2.200C11.500 8 11 5.500 12 3z" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M9 21h6" /></>,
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
  nav: <path d="M3 11 21 3l-8 18-2-8z" />,
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500M20 14v6h-3M14 20h.01" />,
  door: <><path d="M6 21V4h12v17M3.500 21h17" /><path d="M14.500 12.500h.01" /></>,
  hand: <><circle cx="12" cy="8" r="3.500" /><path d="M5 20c0-4 3-6.500 7-6.500s7 2.500 7 6.500M17 4l3 3M20 4l-3 3" /></>,
  mute: <path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2M16 4l4 4M20 4l-4 4" />,
  pinq: <><path d="M12 21s-6.500-5.600-6.500-10.500a6.500 6.500 0 0 1 13 0C18.500 15.400 12 21 12 21z" /><path d="M10 10l4 4M14 10l-4 4" /></>,
  drop: <path d="M12 4s6 6.500 6 10.500a6 6 0 0 1-12 0C6 10.500 12 4 12 4z" />,
  gift: <path d="M5 11h14v9H5zM3.500 7.500h17V11h-17zM12 7.500V20M12 7.500C9 7.500 7.500 3.500 10 3.500c1.500 0 2 2 2 4 0-2 .5-4 2-4 2.500 0 1 4-2 4z" />,
  cal: <><rect x="4" y="5.500" width="16" height="14.500" rx="1.500" /><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4" /></>,
  off: <path d="M12 4v8M7 6.500a7.500 7.500 0 1 0 10 0" />,
  paid: <><path d="M5 12.500l4.500 4.500L19 7.500" /><path d="M4 20h16" /></>,
  none: <><rect x="3" y="6.500" width="18" height="11" rx="1.500" /><path d="M4 20 20 4" /></>,
  eye: <><path d="M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6z" /><circle cx="12" cy="12" r="2.500" /></>,
  slip: <><path d="M6 3.500h12v17l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500-2 1.500z" /><path d="M9 8.500h6M9 12.500h6" /></>,
  call: <path d="M6.200 4h3l1.500 4-2 1.500a11 11 0 0 0 5.800 5.800l1.500-2 4 1.500v3a1.800 1.800 0 0 1-2 1.800A15.500 15.500 0 0 1 4.400 6 1.800 1.800 0 0 1 6.200 4z" />,
  out: <path d="M13 4H6v16h7M10 12h10M16.500 8.500L20 12l-3.500 3.500" />,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  retry: <><path d="M19.500 13a7.500 7.500 0 1 1-2-6.500L20 9" /><path d="M20 4v5h-5" /></>,
  hat: <path d="M7 14.500A4 4 0 0 1 7.500 6.500a5 5 0 0 1 9 0A4 4 0 0 1 17 14.500V20H7zM7 17h10" />,
  place: <><path d="M12 21s-6.500-5.600-6.500-10.500a6.500 6.500 0 0 1 13 0C18.500 15.400 12 21 12 21z" /><circle cx="12" cy="10.500" r="2.300" /></>,
  photo: <><rect x="3.500" y="5" width="17" height="14" rx="1.500" /><circle cx="9" cy="10" r="1.600" /><path d="M4 17l5-4 3.500 3 3-2.500 4.500 4" /></>,
  lock: <><rect x="5.500" y="10.500" width="13" height="9.500" rx="1.500" /><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500M12 14.500v2" /></>,
  flask: <path d="M9.500 3.500h5M10.500 3.500v6L5 19a1.200 1.200 0 0 0 1 1.700h12a1.200 1.200 0 0 0 1-1.700l-5.500-9.500v-6M7.500 15h9" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />, down: <path d="M12 5v14M6 13l6 6 6-6" />, more: <path d="M6 9l6 6 6-6" />,
  copy: <><rect x="8.500" y="8.500" width="11" height="11" rx="1.500" /><path d="M15.500 8.500v-4h-11v11h4" /></>,
  crown: <path d="M4 18.500h16M4.500 15.500L4 7l4.500 3.500L12 5l3.500 5.500L20 7l-.5 8.500z" />,
  user: <><circle cx="12" cy="8.500" r="3.500" /><path d="M5 20c0-4 3-6.500 7-6.500s7 2.500 7 6.500" /></>,
  bike: <><circle cx="6" cy="16" r="3.500" /><circle cx="18" cy="16" r="3.500" /><path d="M6 16l4-7h5l3 7M10 9l3 7h-7M14 6h2.500" /></>,
  send: <><path d="M20 4L3.500 11l6.500 2.500L12.500 20z" /><path d="M20 4L10 13.500" /></>,
  box: <><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></>,
  bowl: <><path d="M3.500 11h17a8.500 8 0 0 1-17 0zM8 19.500h8" /><path d="M7 8c1-2 3-3 5-3s4 1 5 3" /></>,
  hot: <><path d="M8 4c-1.500 2 1.500 3 0 5M12 4c-1.500 2 1.500 3 0 5M16 4c-1.500 2 1.500 3 0 5" /><path d="M4 13h16a8 7 0 0 1-16 0z" /></>,
  base: <><ellipse cx="12" cy="6" rx="7" ry="2.800" /><path d="M5 6v12c0 1.500 3 2.800 7 2.800s7-1.300 7-2.800V6M5 12c0 1.500 3 2.800 7 2.800s7-1.300 7-2.800" /></>,
  card: <><rect x="3.500" y="6" width="17" height="12" rx="1.500" /><path d="M3.500 10h17" /></>,
  pulse: <path d="M3 12.500h4l2.500-7 4.500 13 2.500-6H21" />,
  brain: <><circle cx="6" cy="7" r="2.200" /><circle cx="6" cy="17" r="2.200" /><circle cx="18" cy="12" r="2.200" /><path d="M8 8l8 3M8 16l8-3M6 9.200v5.600" /></>,
  bag: <path d="M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0" />,
  bin: <path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5" />,
  back: <><path d="M7.500 5.500L4 9l3.500 3.500" /><path d="M4 9h10a5.500 5.500 0 0 1 0 11H8" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  ring: <path d="M6 16.500h12l-1.500-2.500v-3.500a4.500 4.500 0 0 0-9 0V14zM10 19.500h4M12 4v2" />,
  locked: <><rect x="6" y="11" width="12" height="9" rx="1.500" /><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3" /></>,
  batt: <><rect x="3" y="8" width="16" height="9" rx="1.500" /><path d="M21 11v3M6 11v3M9 11v3" /></>,
  play: <path d="M8 5.500v13l10-6.500z" />,
  loud: <path d="M4 10v4h3.500l4.500 4V6L7.500 10zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />,
  bubble: <><circle cx="12" cy="12" r="8.500" /><circle cx="12" cy="12" r="3" /></>,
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

export function Quiet({ sign, art, title, children, act }: { sign?: StaffSign; art?: ReactNode; title: string; children: ReactNode; act?: ReactNode }) {   // art: a drawing of its own in a larger round (the rider's)
  return <div className={art ? "ks-quiet art" : "ks-quiet"}><i aria-hidden="true">{art ?? (sign && <Sign name={sign} size={42} stroke={1.8} />)}</i><h2>{title}</h2><p>{children}</p>{act}</div>;
}

/** The paper itself: white in Night too. after: what stands under its words, edge to edge (an error line, a bar). */
export const Paper = ({ label, id, children, after }: { label: string; id?: string; children: ReactNode; after?: ReactNode }) => <section className="ui-slip ks-slip" data-theme="day" aria-label={label} id={id}><TornTop /><div className="ks-in">{children}</div>{after}</section>;
export const Dishes = ({ items, veg }: { items: OrderLine[]; veg?: Record<string, boolean> }) => <>{items.map((i) => <div key={i.menu_item_id} className="ks-dish"><b>{i.qty}</b><span>{typeof veg?.[i.menu_item_id] === "boolean" && <VegMark veg={veg[i.menu_item_id]} size={17} />}{i.name}</span></div>)}</>;
export const Note = ({ children, bad }: { children: ReactNode; bad?: boolean }) => <p className={bad ? "ks-note bad" : "ks-note"}><Sign name={bad ? "close" : "chat"} size={22} stroke={2} /><span>{children}</span></p>;

/** An order as a paper slip: white in Night too. late: the time is walnut. part: how much of the cooking time is over (0 to 1). */
export function Slip({ no, time, small, late, part, stamp, items, veg, note, bad, rider, error, children, label, id }: {
  no: string; time?: string | null; small?: string; late?: boolean; part?: number | null; stamp?: string; items: OrderLine[]; veg?: Record<string, boolean>; note?: string | null; bad?: boolean; rider?: ReactNode; error?: string | null; children?: ReactNode; label: string; id?: string;
}) {
  return (
    <Paper label={label} id={id} after={<>{error && <p role="alert" className="ks-err">{error}</p>}{children}</>}>
      <div className="ks-line"><span>No. {no}</span>{time && <b className={late ? "late" : undefined}>{time}{small && <small>{small}</small>}</b>}</div>
      {stamp && <div className="ks-stamp"><span className="ui-stamp small cancelled">{stamp}</span></div>}
      {part != null && <div className={late ? "ks-bar late" : "ks-bar"} aria-hidden="true"><i style={{ width: `${Math.round(Math.min(1, Math.max(0, part)) * 100)}%` }} /></div>}
      <Dishes items={items} veg={veg} />
      {note && <Note bad={bad}>{note}</Note>}
      {rider}
    </Paper>
  );
}

export type Amount = { a: string; under?: string; due?: boolean };
export function Row({ sign, mark, image, bare, one, tone, danger, end, title, sub, amount, out, right, onClick, href, away, label }: { tone?: "y" | "g"; danger?: boolean | "sign"; end?: ReactNode; sign?: StaffSign; mark?: ReactNode; image?: string | null; bare?: boolean; one?: boolean; title: string; sub?: string; amount?: Amount; out?: boolean; right?: ReactNode; onClick?: () => void; href?: string; away?: boolean; label?: string }) {   // one: the line under the title stays one line. end: what stands before the arrow. tone y: it needs somebody, g: it is done
  const goes = !!(onClick || href);
  const inner = <>
    {!bare && (image ? <img src={image} alt="" loading="lazy" /> : <span className={["pi", tone, danger && "w"].filter(Boolean).join(" ")} aria-hidden="true">{mark ?? (sign && <Sign name={sign} />)}</span>)}
    <span className="w"><b className={danger === true ? "danger" : undefined}>{title}</b>{sub && <small>{sub}</small>}</span>
    {amount && <span className="am"><b>{amount.a}</b>{amount.under && <small className={amount.due ? "due" : undefined}>{amount.under}</small>}</span>}
    {end}
    {right ?? (goes ? <i aria-hidden="true">›</i> : null)}
  </>;
  const c = ["ks-row", out && "out", bare && "bare", one && "one", end && "l", amount && (goes ? "sum go" : "sum")].filter(Boolean).join(" ");
  if (href) return <a className={c} aria-label={label} href={href} {...(away ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{inner}</a>;
  return onClick ? <button type="button" className={c} aria-label={label} onClick={onClick}>{inner}</button> : <div className={c}>{inner}</div>;
}
/** What stands at the thumb, above the tabs. text: one line over the bar; loud: it is an error. */
export const StaffFoot = ({ text, loud, look, children }: { text?: string | null; loud?: boolean; look?: "ad"; children?: ReactNode }) => <div className={look ? `ks-foot over ${look}` : "ks-foot over"}>{text && <p role={loud ? "alert" : "status"} className={children ? undefined : "last"}>{text}</p>}{children}</div>;

export function Three<K extends string>({ now, parts, label, onPick, busy }: { now: K; parts: [K, string][]; label: string; onPick: (k: K) => void; busy?: boolean }) {
  return <div className="ks-three" role="group" aria-label={label}>{parts.map(([k, w]) => <button key={k} type="button" aria-pressed={k === now} disabled={busy} onClick={() => { if (k !== now) onPick(k); }}>{w}</button>)}</div>;
}

/** #1235 gap 1: a staff gate whose read failed does not know who this is; it says so and reads again. */
export const StaffDown = ({ title }: { title: string }) => <><StaffTop title={title} sub="Not loaded" /><StaffPage><Quiet sign="retry" title="Could not load">Check your internet and try again.</Quiet></StaffPage><StaffFoot><Pair parts={[{ icon: "retry", word: "Try again", kind: "main", onClick: () => reloadPage() }]} /></StaffFoot></>;
