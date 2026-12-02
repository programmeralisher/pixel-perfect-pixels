import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLk } from "./ctx";
import { rpc } from "./Safety";
import { Avatar, MINI_COLS, btn, card, errCls, muted, nm, type Mini } from "./lk";

type P = NonNullable<Mini> & { id: string };
const RULES = [
  "Be respectful. No harassment, hate or bullying.",
  "No spam, scams or misleading posts.",
  "Don't pretend to be someone else.",
  "Don't share other people's private information.",
  "Photos only (JPG, PNG or WebP). No videos.",
];

export default function Settings({ email }: { email: string }) {
  const { standing, staff } = useLk();
  const [list, setList] = useState<P[]>([]);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data: b, error } = await supabase.from("blocks").select("blocked");
    if (error) return setErr(error.message);
    const ids = ((b ?? []) as { blocked: string }[]).map((x) => x.blocked);
    if (!ids.length) return setList([]);
    const { data: ps } = await supabase.from("profiles").select(`id, ${MINI_COLS}`).in("id", ids);
    setList((ps ?? []) as P[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const unblock = async (id: string) => {
    try { await rpc("unblock_user", { p_target: id }); load(); } catch (e: any) { setErr(e.message); }
  };

  return (
    <div className="space-y-4">
      {err && <p className={errCls}>{err}</p>}
      <div className={`${card} p-5`}>
        <h2 className="mb-3 text-lg font-semibold">Account</h2>
        <p className="text-sm">{email}</p>
        <p className={`mt-1 text-sm ${muted}`}>
          Status: <b className="capitalize text-[var(--lk-text)]">{standing.status}</b>
          {staff && <> · Role: <b className="capitalize text-[var(--lk-text)]">{standing.role}</b></>}
        </p>
      </div>

      <div className={`${card} p-5`}>
        <h2 className="mb-1 text-lg font-semibold">Blocked people</h2>
        <p className={`mb-3 text-sm ${muted}`}>Blocked people can't message you, connect with you, or see your posts, and you won't see theirs.</p>
        {list.length === 0 && <p className={`text-sm ${muted}`}>You haven't blocked anyone.</p>}
        <div className="divide-y divide-[var(--lk-border)]">
          {list.map((p) => (
            <div key={p.id} className="flex items-center gap-3 py-3">
              <Avatar p={p} size={40} />
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{nm(p)}</p>{p.headline && <p className={`truncate text-xs ${muted}`}>{p.headline}</p>}</div>
              <button className={btn} onClick={() => unblock(p.id)}>Unblock</button>
            </div>
          ))}
        </div>
      </div>

      <div className={`${card} p-5`}>
        <h2 className="mb-2 text-lg font-semibold">Community rules</h2>
        <ul className="list-inside list-disc space-y-1 text-sm">{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
        <p className={`mt-3 text-sm ${muted}`}>
          See something that breaks these rules? Use <b>Report</b> on a post, comment or profile. Moderators review every report, and each moderator action is recorded in an audit log.
          Accounts that break the rules can be suspended or banned.
        </p>
      </div>

      <div className={`${card} p-5`}>
        <h2 className="mb-2 text-lg font-semibold">Privacy</h2>
        <p className={`text-sm ${muted}`}>
          Direct messages can only be read by you and the other person inside the app. They are protected in transit, but they are not end-to-end encrypted.
          Don't share passwords or sensitive information in messages.
        </p>
      </div>
    </div>
  );
}
