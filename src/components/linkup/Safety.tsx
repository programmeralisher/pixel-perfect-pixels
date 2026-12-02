import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLk, type Standing } from "./ctx";
import { btn, btnPrimary, card, field, friendly, muted } from "./lk";

const REASONS = ["Spam or scam", "Harassment or hate", "Inappropriate content", "Impersonation", "Other"];

export async function rpc(name: string, args: Record<string, unknown> = {}) {
  const { error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
}

/** Moderator action: remove someone's content (asks for a reason, saved in the audit log). Returns an error text or null. */
export async function staffRemove(kind: "post" | "comment" | "opportunity", id: number): Promise<string | null> {
  const reason = window.prompt("Why is this being removed? (saved in the audit log)");
  if (!reason) return "cancelled";
  try { await rpc("staff_delete_content", { p_kind: kind, p_ref: id, p_reason: reason }); return null; } catch (e: any) { return e.message as string; }
}

export function ReportButton({ kind, targetId, targetUser, subtle = false }: { kind: "post" | "comment" | "profile" | "opportunity"; targetId: string; targetUser: string; subtle?: boolean }) {
  const { me } = useLk();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("Spam or scam");
  const [details, setDetails] = useState("");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  if (targetUser === me) return null;

  const send = async () => {
    const { error } = await supabase.from("reports").insert({ reporter: me, kind, target_id: targetId, target_user: targetUser, reason, details: details.trim() || null });
    if (error) setMsg(error.code === "23505" ? "You have already reported this. A moderator will look at it." : friendly(error.message));
    else setDone(true);
  };
  const close = () => { setOpen(false); setDone(false); setMsg(""); setDetails(""); };

  return (
    <>
      <button className={subtle ? `text-xs ${muted} hover:underline` : btn} onClick={() => setOpen(true)}>{subtle ? "report" : "Report"}</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={close}>
          <div className={`${card} w-full max-w-sm space-y-3 p-5 text-[var(--lk-text)]`} onClick={(e) => e.stopPropagation()}>
            {done ? (
              <>
                <p className="font-semibold">Thanks for letting us know.</p>
                <p className={`text-sm ${muted}`}>A moderator will review your report. You can also block this person from their profile.</p>
                <button className={btnPrimary} onClick={close}>Close</button>
              </>
            ) : (
              <>
                <h3 className="text-lg font-semibold">Report {kind}</h3>
                <select value={reason} onChange={(e) => setReason(e.target.value)} className={field}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
                <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} maxLength={1000} placeholder="Anything else the moderators should know? (optional)" className={field} />
                {msg && <p className="text-sm text-red-500">{msg}</p>}
                <div className="flex gap-2"><button className={btnPrimary} onClick={send}>Send report</button><button className={btn} onClick={close}>Cancel</button></div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function StatusBanner({ standing }: { standing: Standing }) {
  const expired = standing.status === "suspended" && !!standing.until && new Date(standing.until) <= new Date();
  if (standing.status === "active" || expired) return null;
  const why = standing.reason ? ` Reason: ${standing.reason}` : "";
  const text =
    standing.status === "pending" ? "Your account is waiting for approval. A moderator needs to approve it before you can read or post."
    : standing.status === "suspended" ? `Your account is suspended${standing.until ? ` until ${new Date(standing.until).toLocaleString()}` : ""}. You can read, but you can't post, comment or message.${why}`
    : `Your account has been restricted.${why}`;
  return <p className="mb-4 rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm text-amber-500">{text}</p>;
}
