// CR-0138, 0150: the simulator. What is in the test city in three numbers, two switches, a page for the kitchens and one for the riders; starting over asks for its word. One button at the foot moves the city one step.
import { useEffect, useState } from "react";
import { callSim, clearAll, clearShown, CLEAR_WORD, KNOB_DEFAULTS, readClearAllowed, SEED_DEFAULTS, simDeps, SimError, tickLine, type Knobs, type SimAnswer } from "../lib/sim";
import { getClient } from "../lib/supabase";
import { Amount, Inner, Stats, Step, Switch, TypeSheet } from "../ui/Admin";
import { Row } from "../ui/Staff";
import { RIDER } from "./AdminOrders";
import type { Me } from "./AdminScreen";

const RESET: [string, string][] = [["Goes", "Every made-up kitchen, rider and dish."], ["Stays", "Real kitchens, riders and orders, and every account."]], CLEAR: [string, string][] = [["Goes", "Every kitchen, dish, rider, order, rating and payment."], ["Stays", "The run log and every account."]];
export function AdminSim({ onBack, onReset }: { onBack: () => void; onReset: () => Promise<void>; me: Me }) {
  const [state, setState] = useState<SimAnswer | null>(null), [seed, setSeed] = useState(SEED_DEFAULTS), [knobs, setKnobs] = useState<Knobs>(KNOB_DEFAULTS), [busy, setBusy] = useState<string | null>(null), [note, setNote] = useState<string | null>(null), [loud, setLoud] = useState(false);
  const [page, setPage] = useState<"kitchens" | "riders" | null>(null), [ask, setAsk] = useState<"reset" | "clear" | null>(null), [word, setWord] = useState(""), [allowed, setAllowed] = useState<boolean | null>(null);
  const fail = (e: unknown) => { setNote(e instanceof SimError ? e.message : "Something went wrong. Please try again."); setLoud(true); };
  const run = async (what: string, go: () => Promise<SimAnswer>, say: (a: SimAnswer) => string, apply: (a: SimAnswer) => void = () => undefined) => { setBusy(what); setNote(null); setLoud(false); try { const a = await go(); apply(a); setNote(say(a)); return true; } catch (e) { fail(e); return false; } finally { setBusy(null); } };
  useEffect(() => { callSim("status", {}, simDeps()).then((a) => { setState(a); if (a.knobs) setKnobs(a.knobs); }, fail); if (import.meta.env.VITE_SIM_CLEAR === "1") void readClearAllowed(getClient()).then(setAllowed); }, []);
  const counts = (a: SimAnswer) => setState((s) => ({ ...(s ?? { ok: true }), ...a })), sim = (a: Parameters<typeof callSim>[0], p: Parameters<typeof callSim>[1] = {}) => () => callSim(a, p, simDeps()), n = (x: number | undefined) => (x === undefined ? "–" : String(x));
  const close = () => { setAsk(null); setWord(""); };
  const gone = async () => { counts({ ok: true, kitchens: 0, kitchens_open: 0, riders: 0, riders_online: 0, dishes: 0 }); close(); await onReset(); };
  const reset = async () => { if (await run("reset", sim("reset"), (a) => `Gone: ${a.kitchens} kitchens, ${a.riders} riders, ${a.dishes} dishes.`)) await gone(); else close(); };
  const clear = async () => { if (await run("clear", async () => ({ ...(await clearAll(getClient(), (t) => setNote(`Clearing… ${t.orders.toLocaleString("en-IN")} orders gone`))) }), (a) => `Gone: ${a.kitchens} kitchens, ${a.riders} riders, ${a.dishes} dishes, ${a.orders} orders.`)) await gone(); else close(); };
  const keep = async (k: Knobs) => run("knobs", sim("knobs", k), () => "Saved.", (a) => { if (a.knobs) setKnobs(a.knobs); });
  if (page) return <><Step onBack={() => setPage(null)} /><Knob key={page} kind={page} knobs={knobs} seed={seed} busy={busy} note={note} loud={loud} onBack={() => { setNote(null); setPage(null); }}
    onSave={async (k, s) => { const changed = (Object.keys(k) as (keyof Knobs)[]).some((x) => k[x] !== knobs[x]); setSeed(s); if (changed) await keep(k); else setNote("Saved."); }}
    onSeed={(s) => void (page === "kitchens" ? run("seed", sim("seed_kitchens"), (a) => `Added: ${a.kitchens} kitchens, ${a.dishes} dishes.`, counts) : run("seed", sim("seed_riders", s), (a) => `Added: ${a.riders} riders.`, counts)).then(onReset)} /></>;
  const canClear = clearShown(import.meta.env.VITE_SIM_CLEAR, allowed);
  return (
    <>
      <Inner title="Simulator" sub="Made up. Real orders never change." onBack={onBack} text={note} loud={loud} foot={[{ icon: "next", word: "Move the city one step", busy: busy === "tick", onClick: () => void run("tick", sim("tick"), (a) => tickLine(a).replace(/^Tick: /, "")) }]}>
        <div className="ks-card"><Stats list={[[n(state?.kitchens), "Kitchens"], [n(state?.riders), "Riders"], [n(state?.dishes), "Dishes"]]} /></div>
        <div className="ks-list first">
          <Switch title="City moves every minute" sub="Riders walk, a few dishes sell out" on={state?.enabled === true} off={!state || !!busy} onChange={(v) => void run("on", sim(v ? "enable" : "disable"), (a) => (a.enabled ? "The city moves every minute." : "The city stands still."), (a) => counts({ ok: true, enabled: a.enabled }))} />
          <Switch title="Demo mode" sub="Everything open and quick, for a demo" on={knobs.demo === true} off={!state || !!busy} onChange={(v) => void run("demo", sim("knobs", { demo: v }), (a) => (a.knobs?.demo ? "Demo mode is on." : "Demo mode is off. Your old numbers are back."), (a) => { if (a.knobs) setKnobs(a.knobs); })} />
        </div>
        <h2 className="ks-group">What happens in the city</h2>
        <div className="ks-list"><Row sign="hat" title="Kitchens" sub={`Turn away ${knobs.reject_pct}% · sold out ${knobs.sold_out_pct}% · slow ${knobs.delay_pct}%`} onClick={() => { setNote(null); setPage("kitchens"); }} /><Row mark={RIDER} title="Riders" sub={`${seed.riders_per_kitchen} each kitchen · ${seed.online_pct}% online`} onClick={() => { setNote(null); setPage("riders"); }} /></div>
        <h2 className="ks-group">Start over</h2>
        <div className="ks-list"><Row sign="retry" danger title="Reset the city" sub="Made-up kitchens, riders and dishes go" onClick={() => setAsk("reset")} />{canClear && <Row sign="bin" danger title="Clear everything" sub="Every order and rating goes too" onClick={allowed ? () => setAsk("clear") : undefined} />}</div>
      </Inner>
      {ask === "reset" && <TypeSheet title="Reset the city?" sub="It takes away what the simulator made. It cannot be undone." facts={RESET} word="RESET" act="Reset" icon="retry" keep="Keep the city" value={word} onValue={setWord} busy={busy === "reset"} onDo={() => void reset()} onClose={close} />}
      {ask === "clear" && <TypeSheet title="Clear everything?" sub="This empties the test city. It cannot be undone." facts={CLEAR} word={CLEAR_WORD} act="Clear" icon="bin" keep="Keep the city" value={word} onValue={setWord} busy={busy === "clear"} onDo={() => void clear()} onClose={close} />}
    </>
  );
}
type Seed = typeof SEED_DEFAULTS;
function Knob({ kind, knobs, seed, busy, note, loud, onBack, onSave, onSeed }: { kind: "kitchens" | "riders"; knobs: Knobs; seed: Seed; busy: string | null; note: string | null; loud: boolean; onBack: () => void; onSave: (k: Knobs, s: Seed) => Promise<void>; onSeed: (s: Seed) => void }) {
  const [k, setK] = useState(knobs), [s, setS] = useState(seed), pct = (v: string) => Math.min(100, Number(v) || 0), dirty = (["reject_pct", "sold_out_pct", "delay_pct", "rider_drop_pct"] as const).some((x) => k[x] !== knobs[x]) || s.riders_per_kitchen !== seed.riders_per_kitchen || s.online_pct !== seed.online_pct;
  const p = (key: "reject_pct" | "sold_out_pct" | "delay_pct" | "rider_drop_pct", title: string) => <Amount title={title} after="%" max={3} value={String(k[key])} onChange={(v) => setK({ ...k, [key]: pct(v) })} />;
  return (
    <Inner title={kind === "kitchens" ? "Kitchens" : "Riders"} sub="Simulator" onBack={onBack} text={note} loud={loud} foot={[{ icon: "close", word: "Cancel", off: !dirty, onClick: () => { setK(knobs); setS(seed); } }, { icon: "check", word: "Save", kind: dirty ? "main" : "asleep", off: !dirty, busy: busy === "knobs", onClick: () => void onSave(k, s) }]}>
      <div className="ks-card rows bare">{kind === "kitchens" ? <>{p("reject_pct", "Turn an order away")}{p("sold_out_pct", "A dish is sold out")}{p("delay_pct", "Cook slowly")}</>
        : <><Amount title="Riders for each kitchen" sub="1 to 20" max={2} value={String(s.riders_per_kitchen)} onChange={(v) => setS({ ...s, riders_per_kitchen: Math.min(20, Math.max(v === "" ? 0 : 1, Number(v) || 0)) })} /><Amount title="Online" sub="Of all riders" after="%" max={3} value={String(s.online_pct)} onChange={(v) => setS({ ...s, online_pct: pct(v) })} />{p("rider_drop_pct", "Drop out on the way")}</>}</div>
      <h2 className="ks-group">Put them in the city</h2>
      <div className="ks-list">{kind === "kitchens" ? <Row sign="hat" title="Add ten sample kitchens" sub="With menus and photos. Riders stay." right={<button type="button" className="do" disabled={!!busy} onClick={() => onSeed(s)}>Add</button>} /> : <Row mark={RIDER} title="Add sample riders" sub="For every sample kitchen" right={<button type="button" className="do" disabled={!!busy} onClick={() => onSeed({ ...s, riders_per_kitchen: Math.max(1, s.riders_per_kitchen) })}>Add</button>} />}</div>
    </Inner>
  );
}
