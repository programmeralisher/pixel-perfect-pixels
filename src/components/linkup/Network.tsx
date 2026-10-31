import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Avatar, MINI_COLS, btn, btnPrimary, card, errCls, field, muted, nm, type Mini } from "./lk";

type P = NonNullable<Mini> & { id: string; skills?: string[] | null };
type Row = { id: number; requester: string; receiver: string; status: string };

function PersonRow({ p, children, onOpen }: { p: P; children?: React.ReactNode; onOpen: (id: string) => void }) {
  return (
    <div className="flex items-center gap-3 p-4">
      <button onClick={() => onOpen(p.id)}><Avatar p={p} size={48} /></button>
      <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(p.id)}>
        <span className="block font-semibold">{nm(p)}</span>
        {p.headline && <span className={`block truncate text-sm ${muted}`}>{p.headline}</span>}
        {p.skills && p.skills.length > 0 && <span className={`block truncate text-xs ${muted}`}>{p.skills.join(" · ")}</span>}
      </button>
      {children}
    </div>
  );
}

export default function Network({ me, onUser, onChat }: { me: string; onUser: (id: string) => void; onChat: (id: string) => void }) {
  const [invites, setInvites] = useState<(Row & { p: P | null })[]>([]);
  const [mine, setMine] = useState<P[]>([]);
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<P[]>([]);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("connections").select("id, requester, receiver, status");
    if (error) return setErr(error.message);
    const rows = (data ?? []) as Row[];
    const ids = [...new Set(rows.flatMap((r) => [r.requester, r.receiver]))].filter((x) => x !== me);
    const map = new Map<string, P>();
    if (ids.length) {
      const { data: ps } = await supabase.from("profiles").select(`id, ${MINI_COLS}`).in("id", ids);
      ((ps ?? []) as P[]).forEach((p) => map.set(p.id, p));
    }
    setInvites(rows.filter((r) => r.status === "pending" && r.receiver === me).map((r) => ({ ...r, p: map.get(r.requester) ?? null })));
    setMine(rows.filter((r) => r.status === "accepted").map((r) => map.get(r.requester === me ? r.receiver : r.requester)).filter((x): x is P => !!x));
  }, [me]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const t = q.replace(/[,()%]/g, "").trim();
    let req = supabase.from("profiles").select(`id, skills, ${MINI_COLS}`).neq("id", me).limit(60);
    if (t) req = req.or(`username.ilike.%${t}%,full_name.ilike.%${t}%,headline.ilike.%${t}%,skills.cs.{${t}}`);
    req.then(({ data }) => setPeople((data ?? []) as P[]));
  }, [q, me]);

  const answer = async (id: number, ok: boolean) => {
    const { error } = ok ? await supabase.from("connections").update({ status: "accepted" }).eq("id", id) : await supabase.from("connections").delete().eq("id", id);
    if (error) setErr(error.message); else load();
  };

  return (
    <div className="space-y-6">
      {err && <p className={errCls}>{err}</p>}
      {invites.length > 0 && (
        <div><h3 className="mb-2 font-semibold">Invitations ({invites.length})</h3>
          <div className={`${card} divide-y divide-[var(--lk-border)]`}>
            {invites.map((i) => i.p && (
              <PersonRow key={i.id} p={i.p} onOpen={onUser}>
                <button className={btnPrimary} onClick={() => answer(i.id, true)}>Accept</button>
                <button className={btn} onClick={() => answer(i.id, false)}>Ignore</button>
              </PersonRow>
            ))}
          </div>
        </div>
      )}
      <div><h3 className="mb-2 font-semibold">My connections ({mine.length})</h3>
        <div className={`${card} divide-y divide-[var(--lk-border)]`}>
          {mine.length === 0 && <p className={`p-4 text-sm ${muted}`}>No connections yet. Find people below and press Connect on their profile.</p>}
          {mine.map((p) => <PersonRow key={p.id} p={p} onOpen={onUser}><button className={btn} onClick={() => onChat(p.id)}>✉ Message</button></PersonRow>)}
        </div>
      </div>
      <div><h3 className="mb-2 font-semibold">Find people</h3>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, headline or skill…" className={`${field} mb-3`} />
        <div className={`${card} divide-y divide-[var(--lk-border)]`}>
          {people.length === 0 && <p className={`p-4 text-sm ${muted}`}>No one found.</p>}
          {people.map((p) => <PersonRow key={p.id} p={p} onOpen={onUser} />)}
        </div>
      </div>
    </div>
  );
}
