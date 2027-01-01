// CR-0137: two lists of photos, the welcome's and the menu banner's, in the shape and the order customers see them. A change in one never touches the other; the last photo cannot go.
import { useEffect, useRef, useState } from "react";
import { PHOTO_TYPES } from "../lib/admin";
import { photoUrl, MAX_SLIDES } from "../lib/kitchenPage";
import { newId } from "../lib/newId";
import { smallPhoto } from "../lib/orderEnd";
import { getClient } from "../lib/supabase";
import { Waiting } from "../ui";
import { By, Field, Inner, Photo, Step } from "../ui/Admin";
import { Sign, type StaffSign } from "../ui/Staff";

export type PhotoRow = { id: string; object: string; line: string; under: string };
type Which = "welcome" | "banner";
export async function readPhotos(list: Which): Promise<PhotoRow[]> { const { data, error } = await getClient().rpc("app_photos_get_v1", { p_list: list }); if (error || !Array.isArray(data)) throw error ?? new Error("no answer"); return data as PhotoRow[]; }
type Change = { what: "add" | "words" | "photo" | "earlier" | "later" | "remove"; id?: string; object?: string; line?: string };
async function change(list: Which, c: Change): Promise<PhotoRow[] | string> {
  const { data, error } = await getClient().rpc("app_photos_change_v1", { p_list: list, p_what: c.what, p_id: c.id ?? null, p_object: c.object ?? null, p_line: c.line ?? null, p_under: null });
  const a = data as { ok?: boolean; message?: string; photos?: PhotoRow[] } | null;
  return !error && a?.ok && a.photos ? a.photos : a?.message ?? "Could not save. Check your internet and try again.";
}
async function put(f: File): Promise<string | null> {
  try { const object = `list/${newId()}.jpg`, up = await getClient().storage.from("app-photos").upload(object, await smallPhoto(f), { contentType: "image/jpeg", cacheControl: "31536000" }); return up.error ? null : object; } catch { return null; }
}
const T: Record<Which, { title: string; sub: string; max: number }> = { welcome: { title: "Welcome photos", sub: "The first screen, in this order", max: MAX_SLIDES }, banner: { title: "Menu banner photos", sub: "On top of the menu, in this order", max: MAX_SLIDES - 1 } };   // the kitchen's own photo of the day is the banner's first

export function PhotoList({ list, onBack }: { list: Which; onBack: () => void }) {
  const [rows, setRows] = useState<PhotoRow[] | null>(null), [today, setToday] = useState<string | null>(null), [one, setOne] = useState<string | null>(null), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false), file = useRef<HTMLInputElement>(null), t = T[list], from = list === "banner" ? 2 : 1;
  useEffect(() => {
    let on = true;
    readPhotos(list).then((r) => { if (on) setRows(r); }, () => { if (on) setError("Could not load. Check your internet and try again."); });
    if (list === "banner") void (async () => {   // today's own photo of any kitchen that has one, only as a sample of the first place
      const c = getClient(), { data: ks } = await c.from("kitchens").select("id").eq("active", true).order("name");
      for (const k of (ks ?? []) as { id: string }[]) { const { data } = await c.rpc("kitchen_photo_today_v1", { p_kitchen: k.id }), p = data as { object?: string } | null; if (p?.object) { if (on) setToday(p.object); return; } }
    })().catch(() => undefined);
    return () => { on = false; };
  }, [list]);
  const run = async (c: Change) => { setBusy(true); setError(null); const r = await change(list, c); setBusy(false); if (typeof r === "string") { setError(r); return null; } setRows(r); return r; };
  const add = async (f: File | undefined) => { if (!f) return; setBusy(true); setError(null); const o = await put(f); if (!o) { setBusy(false); return setError("The photo did not arrive. Choose it again."); } const r = await run({ what: "add", object: o }); if (r) setOne(r.at(-1)!.id); };
  const i = rows?.findIndex((r) => r.id === one) ?? -1, now = i >= 0 ? rows![i] : null;
  if (now) return <><Step onBack={() => setOne(null)} /><OnePhoto key={now.id} title={`Photo ${i + from}`} sub={t.title} row={now} wide={list === "banner"} first={i === 0} last={i === rows!.length - 1} alone={rows!.length === 1} busy={busy} error={error} onError={setError} onBack={() => { setError(null); setOne(null); }} run={run} /></>;
  return (
    <Inner title={t.title} sub={t.sub} onBack={onBack} text={error} loud foot={[{ icon: "plus", word: "Add a photo", kind: rows && rows.length >= t.max ? "asleep" : undefined, off: !rows || rows.length >= t.max, busy, onClick: () => file.current?.click() }]}>
      <input ref={file} type="file" className="as-hide" tabIndex={-1} aria-label="Choose a photo" accept={PHOTO_TYPES.join(",")} onChange={(e) => { void add(e.target.files?.[0]); e.target.value = ""; }} />
      {!rows ? !error && <Waiting /> : <div className="as-grid">
        {list === "banner" && <div><Photo src={today ? photoUrl(today) : null} no="Today" today h="wide" /><p>From the kitchen</p></div>}
        {rows.map((r, n) => <div key={r.id}><Photo src={photoUrl(r.object)} no={String(n + from)} h={list === "banner" ? "wide" : "tall"} label={`Photo ${n + from}, ${r.line || "no words"}`} onClick={() => setOne(r.id)} /><p>{r.line || "No words"}</p></div>)}
      </div>}
      {list === "banner" && rows && <div className="as-note"><By>The first place is the kitchen's own photo of the day. On a day without one, the menu starts with photo 2.</By></div>}
    </Inner>
  );
}
function OnePhoto({ title, sub, row, wide, first, last, alone, busy, error, onError, onBack, run }: { title: string; sub: string; row: PhotoRow; wide: boolean; first: boolean; last: boolean; alone: boolean; busy: boolean; error: string | null; onError: (e: string | null) => void; onBack: () => void; run: (c: Change) => Promise<PhotoRow[] | null> }) {
  const [line, setLine] = useState(row.line), file = useRef<HTMLInputElement>(null);
  const save = async () => { if (line.trim() === row.line || (await run({ what: "words", id: row.id, line: line.trim() }))) onBack(); };
  const swap = async (f: File | undefined) => { if (!f) return; onError(null); const o = await put(f); if (o) await run({ what: "photo", id: row.id, object: o }); else onError("The photo did not arrive. Choose it again."); };
  const B = ({ sign, word, off, cls, onClick }: { sign: StaffSign; word: string; off?: boolean; cls?: string; onClick: () => void }) => <button type="button" className={cls} disabled={off || busy} onClick={onClick}><Sign name={sign} size={21} /><span>{word}</span></button>;
  return (
    <Inner title={title} sub={sub} onBack={onBack} text={error} loud foot={[{ icon: "close", word: "Cancel", onClick: onBack }, { icon: "check", word: "Save", kind: "main", busy, onClick: () => void save() }]}>
      <Photo src={photoUrl(row.object)} h={wide ? "day" : "one"} />
      <div className="as-form as-words"><Field label="Words on the photo" maxLength={40} autoComplete="off" value={line} onChange={(v) => { setLine(v); onError(null); }} /></div>
      <div className="ui-say-grid as-acts" role="group" aria-label="This photo"><B sign="up" word="Show earlier" off={first} onClick={() => void run({ what: "earlier", id: row.id })} /><B sign="down" word="Show later" off={last} onClick={() => void run({ what: "later", id: row.id })} /><B sign="cam" word="Change photo" onClick={() => file.current?.click()} /><B sign="bin" word="Remove" cls="no" off={alone} onClick={() => void run({ what: "remove", id: row.id }).then((r) => { if (r) onBack(); })} /></div>
      <input ref={file} type="file" className="as-hide" tabIndex={-1} aria-label="Choose another photo" accept={PHOTO_TYPES.join(",")} onChange={(e) => { void swap(e.target.files?.[0]); e.target.value = ""; }} />
    </Inner>
  );
}
