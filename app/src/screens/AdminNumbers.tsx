// CR-0135, 0143: the day in numbers. Cash first and largest, the orders under it, then the five numbers that say if the app works, then the kitchens. Yesterday has the same page.
import { useCallback, useEffect, useState } from "react";
import { first, indiaDay, longDay, readNumbers, type Numbers } from "../lib/adminDay";
import { endedRows, leftOf100, missedOf, missedSub, missedTitle, readDayAi, readMissed, type DayAi } from "../lib/adminMissed";
import type { LostDemandLine } from "../brain/lostDemand";
import { indiaClock } from "../lib/aiKitchen";
import { formatRupees } from "../lib/money";
import { getClient } from "../lib/supabase";
import { Waiting } from "../ui";
import { Bar, Stats } from "../ui/Admin";
import { Row, StaffPage, StaffTop } from "../ui/Staff";
import { CouldNotLoad, RIDER } from "./AdminOrders";
import type { Go } from "./AdminScreen";

const kept: Partial<Record<"today" | "yesterday", Numbers>> = {};   // what was last seen stands while the new answer comes
export function AdminNumbers({ go, live, onCity }: { go: (p: Go) => void; live: number; onCity: () => void }) {
  const [which, setWhich] = useState<"today" | "yesterday">("today"), [n, setN] = useState<Numbers | null>(null), [down, setDown] = useState(false), past = which === "yesterday", day = indiaDay(past ? 1 : 0);
  const load = useCallback(async () => { setDown(false); const old = kept[which]; setN(old?.day === day ? old : null); try { const x = await readNumbers(getClient(), day); kept[which] = x; setN(x); } catch { setDown(true); } }, [which, day]);
  useEffect(() => { void load(); }, [load, live]);
  // Stage 9: what we could not take, why orders ended, what is missing in the record. Without an answer nothing of it shows.
  const [ai, setAi] = useState<{ day: string; one: DayAi | null; lost: LostDemandLine[] } | null>(null);
  useEffect(() => { let on = true; const c = getClient(); void Promise.all([readDayAi(c, day).catch(() => null), readMissed(c, day, day).catch(() => null)]).then(([one, m]) => { if (on) setAi({ day, one, lost: m ? missedOf(m) : [] }); }); return () => { on = false; }; }, [day, live]);
  const seen = ai?.day === day ? ai : null, lost = seen?.lost ?? [], ended = past && seen?.one ? endedRows(seen.one) : [], endedN = ended.reduce((x, e) => x + e.n, 0), left = seen?.one ? leftOf100(seen.one) : null;
  if (down && !n) return <CouldNotLoad title="Numbers" onAgain={() => void load()} />;
  const v = (x: string) => <span className="m">{x}</span>, today = past ? "yesterday" : "today";
  return (
    <>
      <StaffTop title="Numbers" sub={longDay(new Date(`${day}T12:00:00+05:30`))} />
      <StaffPage>
        <section className="as-lead" aria-label={`Cash ${today}`}>
          <Bar slim label="Which day" now={which} parts={[["today", "Today"], ["yesterday", "Yesterday"]]} onPick={setWhich} />
          <b>Cash {today}</b><p className="as-sumbig">{n ? formatRupees(n.cash_paise) : "–"}</p>
          <Stats line list={past ? [[String(n?.orders ?? "–"), "Orders"], [String(n?.delivered ?? "–"), "Delivered"], [String(n?.cancelled ?? "–"), "Ended early"]] : [[String(n?.orders ?? "–"), "Orders"], [String(n?.delivered ?? "–"), "Delivered"], [String(n?.live ?? "–"), "Live"], [String(n?.cancelled ?? "–"), "Cancelled"]]} />
        </section>
        {!n ? <Waiting /> : <>
          <div className="as-gap" />
          {lost.length > 0 && <div className="ks-list"><Row sign="none" tone="y" title={missedTitle(lost.length)} sub={missedSub(lost)} onClick={() => go({ k: "missed" })} /></div>}
          {ended.length > 0 && <><h2 className="ks-group">{endedN === 1 ? "Why 1 order ended" : `Why ${endedN} orders ended`}</h2><div className="ks-list">{ended.map((e) => <Row key={`${e.title}${e.sub}`} sign={e.sign} title={e.title} sub={e.sub} right={v(String(e.n))} />)}</div></>}
          {past && seen?.one && (seen.one.no_ready.length > 0 || seen.one.dark.length > 0) && <><h2 className="ks-group">Missing in our record</h2><div className="ks-list">
            {seen.one.no_ready.map((k) => <Row key={k.kitchen_id} sign="check" title={`${k.n} ${k.n === 1 ? "order" : "orders"} without a Ready tap`} sub={k.kitchen} onClick={() => go({ k: "kitchen", id: k.kitchen_id })} />)}
            {seen.one.dark.map((d) => <Row key={d.rider_id} mark={RIDER} title={`${first(d.name, "A rider")}'s location was off for ${Math.round((Date.parse(d.to) - Date.parse(d.from)) / 60_000)} min`} sub={`From ${indiaClock(d.from).replace(/ [ap]m$/, (x) => (x === indiaClock(d.to).slice(-3) ? "" : x))} to ${indiaClock(d.to)}`} onClick={onCity} />)}
          </div></>}
          <h2 className="ks-group">Is it working?</h2>
          <div className="ks-list">
            <Row sign="check" title="On time" sub={`Of the orders delivered ${today}`} right={v(`${n.on_time} of ${n.timed}`)} />
            <Row sign="clock" title="From order to door" sub="Half of them came faster" right={v(n.door_min === null ? "–" : `${n.door_min} min`)} />
            <Row sign="star" title="Food" sub="Stars, last 7 days" right={v(n.food === null ? "–" : Number(n.food).toFixed(1))} />
            <Row mark={RIDER} title="Riders" sub="Stars, last 7 days" right={v(n.riders === null ? "–" : Number(n.riders).toFixed(1))} />
            <Row sign="retry" title="Ordered before" sub={past ? "Of yesterday's customers" : "Of today's customers"} right={v(`${n.before} of ${n.people}`)} />
            {left !== null && <Row sign="bowl" title="Food left over" sub="Of 100 plates. Goal: under 8" right={v(left)} />}
          </div>
          {n.kitchens.length > 0 && <><h2 className="ks-group">Kitchens</h2><div className="ks-list">{n.kitchens.map((k) => <Row key={k.id} sign="hat" title={k.name} sub={`${k.orders} ${k.orders === 1 ? "order" : "orders"} · ${k.delivered} delivered`} end={v(formatRupees(k.cash_paise))} onClick={() => go({ k: "kitchen", id: k.id })} />)}</div></>}
        </>}
      </StaffPage>
    </>
  );
}
