import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/lib/supabase";

type AppId = "linkup" | "git" | "galaxy";
const APPS = [
  { id: "linkup", label: "J-Linkup", note: "Student network", to: "/linkup" },
  { id: "git", label: "J-GIT", note: "Code & pull requests", to: "/git" },
  { id: "galaxy", label: "Galaxy", note: "Explore the J-UniVerse", to: "/galaxy" },
] as const;

export function EmailBadge({ email, size = 32 }: { email: string; size?: number }) {
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.42 }} className="flex items-center justify-center rounded-full bg-[#2f81f7] font-semibold uppercase text-white">
      {(email[0] ?? "?")}
    </span>
  );
}

export default function AppMenu({ current, email, avatar, extra = [], theme, onToggleTheme }: {
  current: AppId;
  email: string;
  avatar: ReactNode;
  extra?: { label: string; onClick: () => void }[];
  theme?: "dark" | "light";
  onToggleTheme?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const row = "flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-[var(--lk-hover,#21262d)]";
  const signOut = async () => { await supabase.auth.signOut(); nav({ to: "/login", replace: true }); };

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-label="Open menu" className="block rounded-full">{avatar}</button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-lg border border-[var(--lk-border,#30363d)] bg-[var(--lk-card,#161b22)] text-[var(--lk-text,#e6edf3)] shadow-2xl">
            <p className="truncate border-b border-[var(--lk-border,#30363d)] px-4 py-3 text-xs text-[var(--lk-muted,#8b949e)]">{email}</p>
            <p className="px-4 pb-1 pt-3 text-[11px] uppercase tracking-wider text-[var(--lk-muted,#8b949e)]">Switch app</p>
            {APPS.map((a) => (
              <button key={a.id} className={row} onClick={() => { setOpen(false); if (a.id !== current) nav({ to: a.to }); }}>
                <span><span className={`block ${a.id === current ? "font-semibold" : ""}`}>{a.label}</span><span className="block text-xs text-[var(--lk-muted,#8b949e)]">{a.note}</span></span>
                {a.id === current && <span className="text-[var(--lk-accent,#58a6ff)]">●</span>}
              </button>
            ))}
            {(extra.length > 0 || onToggleTheme) && <div className="my-1 border-t border-[var(--lk-border,#30363d)]" />}
            {extra.map((x) => <button key={x.label} className={row} onClick={() => { setOpen(false); x.onClick(); }}>{x.label}</button>)}
            {onToggleTheme && <button className={row} onClick={() => { onToggleTheme(); setOpen(false); }}>{theme === "dark" ? "☀ Light mode" : "🌙 Dark mode"}</button>}
            <div className="border-t border-[var(--lk-border,#30363d)]" />
            <button className={`${row} text-red-400`} onClick={signOut}>Sign out</button>
          </div>
        </>
      )}
    </div>
  );
}
