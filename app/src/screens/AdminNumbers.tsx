// CR-0135, 0143: the day in numbers. Cash first and largest, the orders under it, then the five numbers that say if the app works, then the kitchens. Yesterday has the same page.
import { useCallback, useEffect, useState } from "react";
import { indiaDay, longDay, readNumbers, type Numbers } from "../lib/adminDay";
import { formatRupees } from "../lib/money";
import { getClient } from "../lib/supabase";
import { Waiting } from "../ui";
import { Bar, Stats } from "../ui/Admin";
import { Row, StaffPage, StaffTop } from "../ui/Staff";
import { CouldNotLoad, RIDER } from "./AdminOrders";
import type { Go } from "./AdminScreen";

const kept: Partial<Record<"today" | "yesterday", Numbers>> = {};   // what was last seen stands while the new answer comes
export function AdminNumbers({ go, live }: { go: (p: Go) => void; live: number }) {
  const [which, setWhich] = useState<"today" | "yesterday">("today"), [n, setN] = useState<Numbers | null>(null), [down, setDown] = useState(false), past = which === "yesterday", day = indiaDay(past ? 1 : 0);
  const load = useCallback(async () => { setDown(false); const old = kept[which]; setN(old?.day === day ? old : null); try { const x = await readNumbers(getClient(), day); kept[which] = x; setN(x); } catch { setDown(true); } }, [which, day]);
  useEffect(() => { void load(); }, [load, live]);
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
          <h2 className="ks-group">Is it working?</h2>
          <div className="ks-list">
            <Row sign="check" title="On time" sub={`Of the orders delivered ${today}`} right={v(`${n.on_time} of ${n.timed}`)} />
            <Row sign="clock" title="From order to door" sub="Half of them came faster" right={v(n.door_min === null ? "–" : `${n.door_min} min`)} />
            <Row sign="star" title="Food" sub="Stars, last 7 days" right={v(n.food === null ? "–" : Number(n.food).toFixed(1))} />
            <Row mark={RIDER} title="Riders" sub="Stars, last 7 days" right={v(n.riders === null ? "–" : Number(n.riders).toFixed(1))} />
            <Row sign="retry" title="Ordered before" sub={past ? "Of yesterday's customers" : "Of today's customers"} right={v(`${n.before} of ${n.people}`)} />
          </div>
          {n.kitchens.length > 0 && <><h2 className="ks-group">Kitchens</h2><div className="ks-list">{n.kitchens.map((k) => <Row key={k.id} sign="hat" title={k.name} sub={`${k.orders} ${k.orders === 1 ? "order" : "orders"} · ${k.delivered} delivered`} end={v(formatRupees(k.cash_paise))} onClick={() => go({ k: "kitchen", id: k.id })} />)}</div></>}
        </>}
      </StaffPage>
    </>
  );
}
