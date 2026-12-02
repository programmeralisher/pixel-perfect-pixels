import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Avatar, MINI_COLS, ago, btn, btnPrimary, card, errCls, field, friendly, muted, nm, type Mini } from "./lk";

type Msg = { id: number; sender: string; receiver: string; body: string; created_at: string; read_at: string | null };
type Convo = { other: string; last: Msg; unread: number; p: Mini };

export function Inbox({ me, onOpen, bare }: { me: string; onOpen: (id: string) => void; bare?: boolean }) {
  const [list, setList] = useState<Convo[]>([]);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("messages").select("id, sender, receiver, body, created_at, read_at").or(`sender.eq.${me},receiver.eq.${me}`).order("created_at", { ascending: false }).limit(300);
    if (error) return setErr(error.message);
    const by = new Map<string, Convo>();
    for (const m of (data ?? []) as Msg[]) {
      const other = m.sender === me ? m.receiver : m.sender;
      const c = by.get(other) ?? { other, last: m, unread: 0, p: null };
      if (m.receiver === me && !m.read_at) c.unread++;
      by.set(other, c);
    }
    const ids = [...by.keys()];
    if (ids.length) {
      const { data: ps } = await supabase.from("profiles").select(`id, ${MINI_COLS}`).in("id", ids);
      for (const p of (ps ?? []) as (NonNullable<Mini> & { id: string })[]) { const c = by.get(p.id); if (c) c.p = p; }
    }
    setList([...by.values()]);
  }, [me]);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);
  return (
    <>
      {err && <p className={errCls}>{err}</p>}
      <div className={`${bare ? "" : card} divide-y divide-[var(--lk-border)]`}>
        {list.length === 0 && <p className={`p-6 text-center text-sm ${muted}`}>No conversations yet. Open someone's profile and press Message.</p>}
        {list.map((c) => (
          <button key={c.other} onClick={() => onOpen(c.other)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-[var(--lk-hover)]">
            <Avatar p={c.p} size={44} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between"><span className={c.unread ? "font-bold" : "font-semibold"}>{nm(c.p)}</span><span className={`text-xs ${muted}`}>{ago(c.last.created_at)}</span></span>
              <span className={`block truncate text-sm ${c.unread ? "font-semibold" : muted}`}>{c.last.sender === me ? "You: " : ""}{c.last.body}</span>
            </span>
            {c.unread > 0 && <span className="rounded-full bg-[var(--lk-primary)] px-2 py-0.5 text-xs text-white">{c.unread}</span>}
          </button>
        ))}
      </div>
    </>
  );
}

export function Chat({ me, other, onBack, onUser, height = "h-[70vh]", bare }: { me: string; other: string; onBack: () => void; onUser: (id: string) => void; height?: string; bare?: boolean }) {
  const [p, setP] = useState<Mini>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { supabase.from("profiles").select(MINI_COLS).eq("id", other).maybeSingle().then(({ data }) => setP(data as Mini)); }, [other]);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("messages").select("id, sender, receiver, body, created_at, read_at")
      .or(`and(sender.eq.${me},receiver.eq.${other}),and(sender.eq.${other},receiver.eq.${me})`).order("created_at").limit(300);
    if (error) return setErr(error.message);
    const list = (data ?? []) as Msg[];
    setMsgs((old) => (old.length === list.length && old[old.length - 1]?.id === list[list.length - 1]?.id ? old : list));
    if (list.some((m) => m.receiver === me && !m.read_at)) await supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("receiver", me).eq("sender", other).is("read_at", null);
  }, [me, other]);
  useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [load]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    const { error } = await supabase.from("messages").insert({ sender: me, receiver: other, body });
    if (error) setErr(friendly(error.message)); else load();
  };

  return (
    <div className={`${bare ? "" : card} flex ${height} flex-col`}>
      <div className="flex items-center gap-3 border-b border-[var(--lk-border)] p-3">
        <button className={btn} onClick={onBack}>←</button>
        <button onClick={() => onUser(other)}><Avatar p={p} size={36} /></button>
        <button className="font-semibold" onClick={() => onUser(other)}>{nm(p)}</button>
      </div>
      <div className="flex-1 space-y-2 overflow-auto p-4">
        {err && <p className={errCls}>{err}</p>}
        {msgs.length === 0 && <p className={`text-center text-sm ${muted}`}>Say hello 👋</p>}
        {msgs.map((m) => (
          <div key={m.id} className={`flex ${m.sender === me ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[75%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${m.sender === me ? "bg-[var(--lk-primary)] text-white" : "bg-[var(--lk-hover)]"}`}>
              {m.body}
              <div className={`mt-1 text-[10px] ${m.sender === me ? "text-white/70" : muted}`}>{ago(m.created_at)}{m.sender === me && m.read_at ? " · seen" : ""}</div>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="flex gap-2 border-t border-[var(--lk-border)] p-3">
        <input value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} placeholder="Write a message…" className={field} />
        <button className={btnPrimary} disabled={!text.trim()} onClick={send}>Send</button>
      </div>
    </div>
  );
}
