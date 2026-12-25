// CR-0153: is everything working? One plain page for the owner in place of the open health page: the menu, placing an order, which kitchen's phone rings, codes by SMS, paying online.
import { useCallback, useEffect, useState } from "react";
import { checks, readWorking, report, verdict, type Check, type Keys, type Working } from "../lib/adminDay";
import { getClient } from "../lib/supabase";
import { Waiting } from "../ui";
import { Dot, Inner, Lead } from "../ui/Admin";
import { Row } from "../ui/Staff";
import { appKeys } from "./AdminSettings";

const WORD: Record<Check["state"], [string, "off" | "out" | undefined]> = { ok: ["Works", undefined], bad: ["Stopped", "out"], later: ["Not yet", "off"], look: ["Look", "out"] };
export function WorkingPage({ onBack }: { onBack: () => void }) {
  const [r, setR] = useState<{ w: Working | null; keys: Keys | null; at: number } | null>(null), [busy, setBusy] = useState(true), [note, setNote] = useState<string | null>(null), [now, setNow] = useState(() => Date.now());
  const ask = useCallback(async () => { setBusy(true); setNote(null); const [w, keys] = await Promise.all([readWorking(getClient()).catch(() => null), appKeys().catch(() => null)]); setR({ w, keys, at: Date.now() }); setNow(Date.now()); setBusy(false); }, []);
  useEffect(() => { void ask(); const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t); }, [ask]);
  const l = r ? checks(r.w, r.keys, now) : [], v = verdict(l), m = r ? Math.floor((now - r.at) / 60_000) : 0;
  const send = async () => { const text = report(l, now); try { if (typeof navigator.share === "function") { await navigator.share({ title: "GoServe", text }); return; } } catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; } try { await navigator.clipboard.writeText(text); setNote("The details are copied."); } catch { setNote("Could not copy. Take a picture of this page."); } };
  return (
    <Inner title="Is everything working?" sub={!r ? "Checking…" : m === 0 ? "Checked just now" : `Checked ${m} min ago`} onBack={onBack} text={note} foot={[...(v.bad ? [{ icon: "share" as const, word: "Send details", onClick: () => void send() }] : []), { icon: "retry", word: "Check again", kind: "main", busy, onClick: () => void ask() }]}>
      {!r ? <Waiting /> : <>
        {v.bad ? <div className="ks-card y" role="alert"><h2>{v.title}</h2><p>{v.line}</p></div> : <Lead title={v.title}>{v.line}</Lead>}
        <div className="ks-list">{l.map((x) => <Row key={x.title} sign={x.sign} tone={x.state === "look" ? "y" : undefined} danger={x.state === "bad" && "sign"} title={x.title} sub={x.line} right={x.state === "look" && x.phone ? <a className="do" href={`tel:${x.phone}`} aria-label={`Call ${x.title.replace(/ rings$/, "")}`}>Call</a> : <Dot word={WORD[x.state][0]} look={WORD[x.state][1]} />} />)}</div>
      </>}
    </Inner>
  );
}
