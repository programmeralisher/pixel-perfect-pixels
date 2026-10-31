import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Avatar, Cover, MINI_COLS, btn, card, muted, nm, type Mini, type Prof } from "./lk";

type P = NonNullable<Mini> & { id: string };

export function LeftCard({ p, stats, onView, onNetwork }: { p: Prof | null; stats: { followers: number; connections: number; posts: number }; onView: () => void; onNetwork: () => void }) {
  return (
    <div className={`${card} overflow-hidden`}>
      <Cover url={p?.cover_url} className="h-16" />
      <div className="px-4 pb-4 text-center">
        <button className="relative z-10 -mt-8 inline-block rounded-full border-2 border-[var(--lk-card)] bg-[var(--lk-card)]" onClick={onView}><Avatar p={p} size={64} /></button>
        <button className="block w-full text-lg font-semibold hover:underline" onClick={onView}>{nm(p)}</button>
        {p?.headline && <p className={`text-xs ${muted}`}>{p.headline}</p>}
        {p?.location && <p className={`mt-1 text-xs ${muted}`}>{p.location}</p>}
      </div>
      <div className="space-y-1 border-t border-[var(--lk-border)] px-4 py-3 text-sm">
        <button onClick={onNetwork} className="flex w-full justify-between hover:underline"><span className={muted}>Connections</span><b className="text-[var(--lk-accent)]">{stats.connections}</b></button>
        <div className="flex justify-between"><span className={muted}>Followers</span><b className="text-[var(--lk-accent)]">{stats.followers}</b></div>
        <div className="flex justify-between"><span className={muted}>Posts</span><b className="text-[var(--lk-accent)]">{stats.posts}</b></div>
      </div>
      <button onClick={onView} className="w-full border-t border-[var(--lk-border)] px-4 py-3 text-left text-sm font-semibold hover:bg-[var(--lk-hover)]">View my profile</button>
    </div>
  );
}

export function RightRail({ me, onUser, onJobs }: { me: string; onUser: (id: string) => void; onJobs: () => void }) {
  const [people, setPeople] = useState<P[]>([]);
  const [opps, setOpps] = useState<{ id: number; title: string; company: string | null; kind: string }[]>([]);
  const [sent, setSent] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      const skip = new Set<string>([me]);
      const c = await supabase.from("connections").select("requester, receiver");
      ((c.data ?? []) as { requester: string; receiver: string }[]).forEach((r) => { skip.add(r.requester); skip.add(r.receiver); });
      const ps = await supabase.from("profiles").select(`id, ${MINI_COLS}`).neq("id", me).order("created_at", { ascending: false }).limit(40);
      setPeople(((ps.data ?? []) as P[]).filter((x) => !skip.has(x.id)).slice(0, 5));
      const os = await supabase.from("opportunities").select("id, title, company, kind").order("created_at", { ascending: false }).limit(3);
      setOpps((os.data ?? []) as typeof opps);
    })();
  }, [me]);

  const connect = async (id: string) => {
    const { error } = await supabase.from("connections").insert({ requester: me, receiver: id });
    if (!error) setSent(new Set(sent).add(id));
  };

  return (
    <div className="space-y-4">
      <div className={`${card} p-4`}>
        <h3 className="mb-3 font-semibold">People you may know</h3>
        {people.length === 0 && <p className={`text-sm ${muted}`}>No suggestions right now.</p>}
        <div className="space-y-3">
          {people.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <button onClick={() => onUser(p.id)}><Avatar p={p} size={44} /></button>
              <div className="min-w-0 flex-1">
                <button className="block max-w-full truncate text-sm font-semibold hover:underline" onClick={() => onUser(p.id)}>{nm(p)}</button>
                {p.headline && <p className={`truncate text-xs ${muted}`}>{p.headline}</p>}
                <button className={`${btn} mt-1 !py-0.5 text-xs`} disabled={sent.has(p.id)} onClick={() => connect(p.id)}>{sent.has(p.id) ? "Pending" : "+ Connect"}</button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={`${card} p-4`}>
        <h3 className="mb-3 font-semibold">Latest opportunities</h3>
        {opps.length === 0 && <p className={`text-sm ${muted}`}>Nothing posted yet.</p>}
        <div className="space-y-3">
          {opps.map((o) => (
            <button key={o.id} onClick={onJobs} className="block w-full text-left">
              <span className="block truncate text-sm font-semibold hover:underline">{o.title}</span>
              <span className={`block truncate text-xs ${muted}`}>{o.company ?? "—"} · <span className="capitalize">{o.kind}</span></span>
            </button>
          ))}
        </div>
        <button className="mt-3 text-sm font-semibold text-[var(--lk-accent)] hover:underline" onClick={onJobs}>See all →</button>
      </div>
      <p className={`px-2 text-center text-xs ${muted}`}>J-LINKUP · part of J-UniVerse</p>
    </div>
  );
}
