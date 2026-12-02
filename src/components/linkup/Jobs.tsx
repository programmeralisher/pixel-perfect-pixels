import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { MINI_COLS, ago, btn, btnPrimary, card, errCls, field, friendly, link, muted, nm, safe, type Mini } from "./lk";
import { useLk } from "./ctx";
import { ReportButton, staffRemove } from "./Safety";

type Opp = { id: number; title: string; company: string | null; kind: string; description: string | null; apply_link: string | null; created_at: string; author: string; profiles: Mini };
const empty = { title: "", company: "", kind: "internship", description: "", apply_link: "" };

export default function Jobs({ me, onUser }: { me: string; onUser: (id: string) => void }) {
  const [list, setList] = useState<Opp[]>([]);
  const [f, setF] = useState(empty);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState("");
  const { staff } = useLk();
  const load = useCallback(() => {
    supabase.from("opportunities").select(`id, title, company, kind, description, apply_link, created_at, author, profiles!opportunities_author_fkey(${MINI_COLS})`).order("created_at", { ascending: false }).limit(50).then(({ data }) => setList((data ?? []) as unknown as Opp[]));
  }, []);
  useEffect(load, [load]);
  const add = async () => {
    const { error } = await supabase.from("opportunities").insert({ author: me, title: f.title.trim(), company: f.company.trim() || null, kind: f.kind, description: f.description.trim() || null, apply_link: safe(f.apply_link) || null });
    if (error) return setErr(friendly(error.message));
    setF(empty); setAdding(false); load();
  };
  const del = async (id: number) => { await supabase.from("opportunities").delete().eq("id", id); load(); };
  return (
    <>
      <div className="mb-4 flex"><button className={`${btnPrimary} ml-auto`} onClick={() => setAdding((v) => !v)}>Post an opportunity</button></div>
      {adding && (
        <div className={`${card} mb-4 space-y-2 p-4`}>
          <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Title (e.g. Web developer intern)" className={field} />
          <input value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} placeholder="Company / team" className={field} />
          <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={field}><option value="internship">Internship</option><option value="job">Job</option><option value="project">Project</option></select>
          <textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={3} placeholder="Details" className={field} />
          <input value={f.apply_link} onChange={(e) => setF({ ...f, apply_link: e.target.value })} placeholder="Apply link (https://…)" className={field} />
          <button className={btnPrimary} disabled={!f.title.trim()} onClick={add}>Publish</button>
        </div>
      )}
      {err && <p className={errCls}>{err}</p>}
      <div className="space-y-3">
        {list.length === 0 && <p className={`text-center text-sm ${muted}`}>No opportunities posted yet.</p>}
        {list.map((o) => (
          <div key={o.id} className={`${card} p-4`}>
            <p className="font-semibold">{o.title} <span className={`ml-2 rounded-full border border-[var(--lk-border)] px-2 text-xs font-normal capitalize ${muted}`}>{o.kind}</span></p>
            {o.company && <p className={`text-sm ${muted}`}>{o.company}</p>}
            {o.description && <p className="mt-2 whitespace-pre-wrap text-sm">{o.description}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {safe(o.apply_link) && <a href={safe(o.apply_link)} target="_blank" rel="noreferrer" className={btn}>Apply ↗</a>}
              <span className={`text-xs ${muted}`}>by <button className={link} onClick={() => onUser(o.author)}>{nm(o.profiles)}</button> · {ago(o.created_at)}</span>
              <span className="ml-auto flex gap-2">
                {o.author === me && <button className={btn} onClick={() => del(o.id)}>Delete</button>}
                {o.author !== me && <ReportButton kind="opportunity" targetId={String(o.id)} targetUser={o.author} />}
                {staff && o.author !== me && <button className={btn} onClick={async () => { const e = await staffRemove("opportunity", o.id); if (!e) load(); }}>Remove (mod)</button>}
              </span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
