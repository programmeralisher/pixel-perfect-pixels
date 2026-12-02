import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLk } from "./ctx";
import { rpc } from "./Safety";
import { ago, btn, btnPrimary, card, errCls, field, muted } from "./lk";

type Report = { id: number; kind: string; target_id: string; target_user: string | null; reason: string; details: string | null; status: string; reporter: string; created_at: string; handled_note: string | null };
type Member = { id: string; username: string; full_name: string | null; headline: string | null; role: string; status: string; status_reason: string | null; suspended_until: string | null; created_at: string };
type Log = { id: number; actor: string | null; action: string; target_user: string | null; target_ref: string | null; reason: string | null; created_at: string };

const chip = (c: string) => `rounded-full border px-2 py-0.5 text-xs capitalize ${c}`;
const STATUS_COLOR: Record<string, string> = { active: "border-green-500 text-green-500", pending: "border-amber-500 text-amber-500", suspended: "border-orange-500 text-orange-500", banned: "border-red-500 text-red-500" };

async function nameMap(ids: string[]) {
  const out: Record<string, string> = {};
  if (!ids.length) return out;
  const { data } = await supabase.from("profiles").select("id, username, full_name").in("id", ids);
  ((data ?? []) as { id: string; username: string; full_name: string | null }[]).forEach((p) => { out[p.id] = p.full_name || p.username; });
  return out;
}

function Reports() {
  const { admin } = useLk();
  const [status, setStatus] = useState<"open" | "resolved" | "dismissed">("open");
  const [rows, setRows] = useState<Report[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("reports").select("id, kind, target_id, target_user, reason, details, status, reporter, created_at, handled_note").eq("status", status).order("created_at", { ascending: false }).limit(50);
    if (error) return setErr(error.message);
    const list = (data ?? []) as Report[];
    setNames(await nameMap([...new Set(list.flatMap((r) => [r.reporter, r.target_user].filter((x): x is string => !!x)))]));
    const pv: Record<string, string> = {};
    const idsOf = (k: string) => list.filter((r) => r.kind === k).map((r) => Number(r.target_id)).filter((n) => Number.isFinite(n));
    const posts = idsOf("post"), comments = idsOf("comment"), opps = idsOf("opportunity");
    if (posts.length) ((await supabase.from("posts").select("id, body").in("id", posts)).data as { id: number; body: string }[] | null)?.forEach((p) => { pv[`post:${p.id}`] = p.body; });
    if (comments.length) ((await supabase.from("comments").select("id, body").in("id", comments)).data as { id: number; body: string }[] | null)?.forEach((p) => { pv[`comment:${p.id}`] = p.body; });
    if (opps.length) ((await supabase.from("opportunities").select("id, title").in("id", opps)).data as { id: number; title: string }[] | null)?.forEach((p) => { pv[`opportunity:${p.id}`] = p.title; });
    setPreview(pv);
    setRows(list);
    setErr("");
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const act = async (r: Report, action: "remove" | "suspend" | "ban" | "dismiss") => {
    try {
      if (action === "dismiss") {
        await rpc("resolve_report", { p_id: r.id, p_status: "dismissed", p_note: window.prompt("Note (optional):") ?? "" });
      } else {
        const reason = window.prompt(action === "remove" ? "Why is this being removed? (saved in the audit log)" : "Reason (the user will see this):");
        if (!reason) return;
        if (action === "remove") await rpc("staff_delete_content", { p_kind: r.kind, p_ref: Number(r.target_id), p_reason: reason });
        if (action === "suspend" && r.target_user) await rpc("set_user_status", { p_target: r.target_user, p_status: "suspended", p_reason: reason, p_days: 7, p_purge: false });
        if (action === "ban" && r.target_user) await rpc("set_user_status", { p_target: r.target_user, p_status: "banned", p_reason: reason, p_days: 0, p_purge: false });
        await rpc("resolve_report", { p_id: r.id, p_status: "resolved", p_note: `${action}: ${reason}` });
      }
      load();
    } catch (e: any) { setErr(e.message); }
  };

  return (
    <>
      <div className="mb-4 flex gap-2">{(["open", "resolved", "dismissed"] as const).map((s) => <button key={s} className={`${btn} capitalize ${status === s ? "!border-[var(--lk-accent)]" : ""}`} onClick={() => setStatus(s)}>{s}</button>)}</div>
      {err && <p className={errCls}>{err}</p>}
      {rows.length === 0 && <p className={`text-center text-sm ${muted}`}>No {status} reports.</p>}
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.id} className={`${card} p-4`}>
            <p className="text-sm"><b>{r.reason}</b> <span className={muted}>· {r.kind} · {ago(r.created_at)}</span></p>
            <p className={`text-xs ${muted}`}>Reported by {names[r.reporter] ?? "someone"}{r.target_user ? ` · about ${names[r.target_user] ?? "a user"}` : ""}</p>
            {r.details && <p className="mt-2 text-sm italic">“{r.details}”</p>}
            {preview[`${r.kind}:${r.target_id}`] && <p className="mt-2 whitespace-pre-wrap rounded-md bg-[var(--lk-hover)] p-3 text-sm">{preview[`${r.kind}:${r.target_id}`]}</p>}
            {r.kind !== "profile" && !preview[`${r.kind}:${r.target_id}`] && r.status === "open" && <p className={`mt-2 text-xs ${muted}`}>The content is no longer available.</p>}
            {r.handled_note && <p className={`mt-2 text-xs ${muted}`}>Moderator note: {r.handled_note}</p>}
            {r.status === "open" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {r.kind !== "profile" && preview[`${r.kind}:${r.target_id}`] && <button className={btn} onClick={() => act(r, "remove")}>Remove content</button>}
                {r.target_user && <button className={btn} onClick={() => act(r, "suspend")}>Suspend author 7 days</button>}
                {admin && r.target_user && <button className={btn} onClick={() => act(r, "ban")}>Ban author</button>}
                <button className={btnPrimary} onClick={() => act(r, "dismiss")}>Dismiss</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function Members() {
  const { admin } = useLk();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [rows, setRows] = useState<Member[]>([]);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("staff_members", { p_status: filter || null, p_q: q.replace(/[%,]/g, "") || null });
    if (error) return setErr(error.message);
    setRows((data ?? []) as Member[]);
    setErr("");
  }, [q, filter]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const set = async (m: Member, status: "active" | "suspended" | "banned") => {
    try {
      let reason = "";
      let days = 7;
      if (status !== "active") {
        reason = window.prompt(status === "banned" ? "Reason for the ban (the user will see this):" : "Reason for the suspension (the user will see this):") ?? "";
        if (!reason) return;
        if (status === "suspended") days = Math.min(Math.max(Number(window.prompt("How many days? (1-30)", "7")) || 7, 1), 30);
      } else reason = m.status === "pending" ? "approved" : "restored";
      const purge = status === "banned" && window.confirm("Also delete all of this person's posts, comments and opportunities?");
      await rpc("set_user_status", { p_target: m.id, p_status: status, p_reason: reason, p_days: days, p_purge: purge });
      load();
    } catch (e: any) { setErr(e.message); }
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members…" className={`${field} max-w-xs`} />
        {["", "pending", "active", "suspended", "banned"].map((s) => <button key={s} className={`${btn} capitalize ${filter === s ? "!border-[var(--lk-accent)]" : ""}`} onClick={() => setFilter(s)}>{s || "all"}</button>)}
      </div>
      {err && <p className={errCls}>{err}</p>}
      <div className={`${card} divide-y divide-[var(--lk-border)]`}>
        {rows.length === 0 && <p className={`p-4 text-sm ${muted}`}>No members found.</p>}
        {rows.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{m.full_name || m.username} <span className={`text-xs font-normal ${muted}`}>@{m.username}</span></p>
              <p className="text-xs"><span className={chip(STATUS_COLOR[m.status] ?? "")}>{m.status}</span>{m.role !== "user" && <span className={`ml-2 ${muted}`}>{m.role}</span>}{m.suspended_until && m.status === "suspended" && <span className={`ml-2 ${muted}`}>until {new Date(m.suspended_until).toLocaleDateString()}</span>}</p>
            </div>
            {m.role !== "admin" && (
              <div className="flex flex-wrap gap-2">
                {m.status === "pending" && <button className={btnPrimary} onClick={() => set(m, "active")}>Approve</button>}
                {(m.status === "suspended" || (m.status === "banned" && admin)) && <button className={btn} onClick={() => set(m, "active")}>Restore</button>}
                {(m.status === "active" || m.status === "pending") && <button className={btn} onClick={() => set(m, "suspended")}>Suspend</button>}
                {admin && m.status !== "banned" && <button className={btn} onClick={() => set(m, "banned")}>{m.status === "pending" ? "Reject (ban)" : "Ban"}</button>}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function AuditLog() {
  const [rows, setRows] = useState<Log[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    supabase.from("mod_actions").select("id, actor, action, target_user, target_ref, reason, created_at").order("created_at", { ascending: false }).limit(60).then(async ({ data }) => {
      const list = (data ?? []) as Log[];
      setNames(await nameMap([...new Set(list.flatMap((r) => [r.actor, r.target_user].filter((x): x is string => !!x)))]));
      setRows(list);
    });
  }, []);
  return (
    <div className={`${card} divide-y divide-[var(--lk-border)]`}>
      {rows.length === 0 && <p className={`p-4 text-sm ${muted}`}>No moderator actions yet.</p>}
      {rows.map((r) => (
        <div key={r.id} className="p-4 text-sm">
          <p><b>{r.action}</b> <span className={muted}>· {ago(r.created_at)}</span></p>
          <p className={`text-xs ${muted}`}>by {r.actor ? names[r.actor] ?? "a moderator" : "—"}{r.target_user ? ` · on ${names[r.target_user] ?? "a user"}` : ""}{r.target_ref ? ` · ref ${r.target_ref}` : ""}</p>
          {r.reason && <p className="mt-1">{r.reason}</p>}
        </div>
      ))}
    </div>
  );
}

export default function Moderation() {
  const [tab, setTab] = useState<"reports" | "members" | "log">("reports");
  return (
    <div>
      <h2 className="mb-1 text-xl font-semibold">Moderation</h2>
      <p className={`mb-4 text-sm ${muted}`}>Only moderators and admins can see this page. Every action here is saved in the audit log.</p>
      <div className="mb-4 flex gap-1 border-b border-[var(--lk-border)]">
        {([["reports", "Reports"], ["members", "Members"], ["log", "Audit log"]] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === t ? "border-[var(--lk-accent)] font-semibold" : `border-transparent ${muted}`}`}>{label}</button>
        ))}
      </div>
      {tab === "reports" ? <Reports /> : tab === "members" ? <Members /> : <AuditLog />}
    </div>
  );
}
