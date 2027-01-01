// CR-0143 (AI-C): Your data. Two choices that take effect at once and are kept by the server as lines (consent_lines), and in plain words what we keep, why and until when.
// The switch turns on the tap; if the server did not take it, it goes back and says so. Whoever learns from orders or shows stars to a kitchen asks chose() in the database first.
import { useEffect, useState } from "react";
import { useBackCloses } from "../lib/back";
import { getClient } from "../lib/supabase";

const NOTICE = "your-data@1";   // the words below; new words get a new number, and each saved line says which words the person saw
type Choice = "learn" | "stars";
const PURPOSE: Record<Choice, string> = { learn: "P4", stars: "P6" };
const OFF: Record<Choice, string> = { learn: "Off. Your orders are left out from today.", stars: "Off. The kitchen does not see them." };
const KEEP: [string, string][] = [["Your number and name", "To run your order · till you delete the account"], ["Your addresses", "To bring the food · till you delete them"],
  ["Your orders and bills", "For your history and for tax"], ["What you tell us", "Stars and notes · till you delete the account"]];

export function YourData({ onBack }: { onBack: () => void }) {
  useBackCloses(true, onBack);
  const [now, setNow] = useState<Record<Choice, boolean> | null>(null), [line, setLine] = useState<string | null>(null), [busy, setBusy] = useState<Choice | null>(null);
  const read = () => { setLine(null); void getClient().rpc("my_choices_v1").then(({ data, error }) => { if (error || !data) setLine("Could not read your choices. Try again."); else setNow(data as Record<Choice, boolean>); }, () => setLine("Could not read your choices. Try again.")); };
  useEffect(read, []);
  const turn = async (c: Choice) => {
    if (!now || busy) return;
    const to = !now[c];
    setBusy(c); setLine(null); setNow({ ...now, [c]: to });
    const ok = await getClient().rpc("consent_set_v1", { p_purpose: PURPOSE[c], p_given: to, p_notice_version: NOTICE }).then(({ data, error }) => !error && (data as { ok?: boolean })?.ok === true, () => false);
    if (!ok) { setNow((n) => n && { ...n, [c]: !to }); setLine("Could not save. Check your internet and try again."); }
    setBusy(null);
  };
  const choice = (c: Choice, title: string, words: string) => (
    <div className="ui-data-choice"><label htmlFor={`data-${c}`}><b>{title}</b><span>{now && !now[c] ? OFF[c] : words}</span></label>
      <input id={`data-${c}`} className="ui-switch" type="checkbox" role="switch" checked={now?.[c] ?? false} disabled={!now} hidden={!now} onChange={() => void turn(c)} /></div>
  );
  return (
    <section className="ui-you-page" role="dialog" aria-modal="true" aria-label="Your data">
      <div className="ui-under" aria-hidden="true" />
      <header className="ui-you-top">
        <button type="button" className="ui-pinmap-back" aria-label="Back" onClick={onBack}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
        </button>
        <h1>Your data</h1>
      </header>
      <div className="ui-account">
        <section className="ui-you-card ui-data" aria-label="Your choices">
          <h2>Your choices</h2>
          {choice("learn", "Learn from my orders", "Without your name. It helps the kitchen cook the right amount.")}
          {choice("stars", "Show my stars to the kitchen", "Without your name.")}
          {line && <p role="alert" className="ui-field-error">{line} {!now && <button type="button" className="ui-link" onClick={read}>Try again</button>}</p>}
        </section>
        <section className="ui-you-card ui-data" aria-label="What we keep">
          <h2>What we keep</h2>
          {KEEP.map(([title, words]) => <p key={title}><b>{title}</b><span>{words}</span></p>)}
        </section>
      </div>
    </section>
  );
}
