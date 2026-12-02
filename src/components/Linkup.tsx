import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import AppMenu from "./AppMenu";
import Logo from "./Logo";
import Dock from "./linkup/Dock";
import Moderation from "./linkup/Moderation";
import Settings from "./linkup/Settings";
import { StatusBanner } from "./linkup/Safety";
import { DEFAULT_STANDING, LkCtx, type Standing } from "./linkup/ctx";
import Feed from "./linkup/Feed";
import Jobs from "./linkup/Jobs";
import Network from "./linkup/Network";
import { Chat, Inbox } from "./linkup/Messages";
import { MyProfile, ProfileView } from "./linkup/Profile";
import { LeftCard, RightRail } from "./linkup/Side";
import { Avatar, MINI_COLS, PROF_COLS, card, muted, nm, type Mini, type Prof } from "./linkup/lk";

const THEMES = {
  dark: { "--lk-bg": "#0d1117", "--lk-card": "#161b22", "--lk-border": "#30363d", "--lk-text": "#e6edf3", "--lk-muted": "#8b949e", "--lk-accent": "#58a6ff", "--lk-primary": "#2f81f7", "--lk-hover": "#21262d", "--lk-input": "#0d1117" },
  light: { "--lk-bg": "#f3f2ef", "--lk-card": "#ffffff", "--lk-border": "#d0d7de", "--lk-text": "#1f2328", "--lk-muted": "#656d76", "--lk-accent": "#0969da", "--lk-primary": "#0a66c2", "--lk-hover": "#eef1f4", "--lk-input": "#ffffff" },
} as const;
type Tab = "feed" | "network" | "messages" | "jobs" | "me" | "settings" | "mod";

const ICONS: Record<Tab, string> = {
  feed: "M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z",
  network: "M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  jobs: "M3 7h18v13H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18",
  messages: "M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  me: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  mod: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
};

type SP = NonNullable<Mini> & { id: string };

function SearchBox({ onPick }: { onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<SP[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = q.replace(/[,()%]/g, "").trim();
    if (t.length < 2) { setRes([]); return; }
    const h = setTimeout(() => {
      supabase.from("profiles").select(`id, ${MINI_COLS}`).or(`username.ilike.%${t}%,full_name.ilike.%${t}%,headline.ilike.%${t}%`).limit(6).then(({ data }) => setRes((data ?? []) as SP[]));
    }, 250);
    return () => clearTimeout(h);
  }, [q]);
  return (
    <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} placeholder="🔍 Search people" className="w-full rounded-md bg-[var(--lk-hover)] px-3 py-2 text-sm text-[var(--lk-text)] outline-none placeholder:text-[var(--lk-muted)]" />
      {open && res.length > 0 && (
        <div className={`${card} absolute left-0 right-0 top-11 z-20 overflow-hidden shadow-xl`}>
          {res.map((p) => (
            <button key={p.id} onMouseDown={() => { onPick(p.id); setQ(""); setOpen(false); }} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-[var(--lk-hover)]">
              <Avatar p={p} size={32} />
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{nm(p)}</span>{p.headline && <span className={`block truncate text-xs ${muted}`}>{p.headline}</span>}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Linkup() {
  const [me, setMe] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [tab, setTab] = useState<Tab>("feed");
  const [viewing, setViewing] = useState<string | null>(null);
  const [chat, setChat] = useState<string | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [dockChat, setDockChat] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [invites, setInvites] = useState(0);
  const [meP, setMeP] = useState<Prof | null>(null);
  const [stats, setStats] = useState({ followers: 0, connections: 0, posts: 0 });
  const [refresh, setRefresh] = useState(0);
  const [standing, setStanding] = useState<Standing>(DEFAULT_STANDING);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try { return localStorage.getItem("linkup-theme") === "light" ? "light" : "dark"; } catch { return "dark"; }
  });

  useEffect(() => {
    const apply = (s: { user: { id: string; email?: string } } | null) => { setMe(s?.user.id ?? null); setEmail(s?.user.email ?? ""); };
    supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => apply(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!me) return;
    (async () => {
      const a = await supabase.from("profiles").select(PROF_COLS).eq("id", me).maybeSingle();
      setMeP(a.data as Prof | null);
      const st = await supabase.rpc("my_standing");
      const row = (st.data as { role: Standing["role"]; status: Standing["status"]; status_reason: string | null; suspended_until: string | null }[] | null)?.[0];
      if (row) setStanding({ role: row.role, status: row.status, reason: row.status_reason, until: row.suspended_until });
      const f = await supabase.from("follows").select("follower", { count: "exact", head: true }).eq("following", me);
      const c = await supabase.from("connections").select("id", { count: "exact", head: true }).eq("status", "accepted");
      const p = await supabase.from("posts").select("id", { count: "exact", head: true }).eq("author", me);
      setStats({ followers: f.count ?? 0, connections: c.count ?? 0, posts: p.count ?? 0 });
    })();
  }, [me, refresh, tab]);

  useEffect(() => {
    if (!me) return;
    const poll = async () => {
      const a = await supabase.from("messages").select("id", { count: "exact", head: true }).eq("receiver", me).is("read_at", null);
      const b = await supabase.from("connections").select("id", { count: "exact", head: true }).eq("receiver", me).eq("status", "pending");
      setUnread(a.count ?? 0); setInvites(b.count ?? 0);
    };
    poll();
    const t = setInterval(poll, 15000);
    return () => clearInterval(t);
  }, [me]);

  const toggle = () => {
    const n = theme === "dark" ? "light" : "dark";
    setTheme(n);
    try { localStorage.setItem("linkup-theme", n); } catch { /* ignore */ }
  };
  const go = (t: Tab) => { setTab(t); setViewing(null); setChat(null); };
  const openUser = (id: string) => { setChat(null); setViewing(id); };
  const openChat = (id: string) => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) { setDockChat(id); setDockOpen(true); }
    else { setViewing(null); setTab("messages"); setChat(id); }
  };
  const openMine = () => me && openUser(me);

  const staff = standing.role === "moderator" || standing.role === "admin";
  const admin = standing.role === "admin";
  const tabs: [Tab, string, number][] = [["feed", "Home", 0], ["network", "Network", invites], ["jobs", "Jobs", 0], ["messages", "Messaging", unread], ["me", "Edit profile", 0]];
  const fullWidth = tab === "messages" && !viewing;

  const content = !me ? null
    : viewing ? <ProfileView id={viewing} me={me} onBack={() => setViewing(null)} onChat={openChat} onUser={openUser} />
    : tab === "messages" ? (chat ? <Chat me={me} other={chat} onBack={() => setChat(null)} onUser={openUser} /> : <Inbox me={me} onOpen={setChat} />)
    : tab === "feed" ? <Feed me={me} meP={meP} onUser={openUser} />
    : tab === "network" ? <Network me={me} onUser={openUser} onChat={openChat} />
    : tab === "jobs" ? <Jobs me={me} onUser={openUser} />
    : tab === "settings" ? <Settings email={email} />
    : tab === "mod" && staff ? <Moderation />
    : <MyProfile me={me} email={email} onChanged={() => setRefresh((n) => n + 1)} />;

  return (
    <LkCtx.Provider value={{ me: me ?? "", standing, staff, admin }}>
    <div style={THEMES[theme] as React.CSSProperties} className="fixed inset-0 overflow-auto bg-[var(--lk-bg)] pb-24 font-sans text-[var(--lk-text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--lk-border)] bg-[var(--lk-card)]">
        <div className="mx-auto flex max-w-[1128px] items-center gap-3 px-4 py-2">
          <button onClick={() => go("feed")} className="flex items-center gap-2" aria-label="J-Linkup home"><Logo size={32} /><span className="hidden text-lg font-bold md:inline">J-Linkup</span></button>
          <SearchBox onPick={openUser} />
          <nav className="ml-auto hidden sm:flex">
            {tabs.map(([t, label, n]) => (
              <button key={t} onClick={() => go(t)} className={`relative flex min-w-14 flex-col items-center border-b-2 px-2 py-1 text-[11px] ${tab === t && !viewing ? "border-[var(--lk-text)] text-[var(--lk-text)]" : `border-transparent ${muted} hover:text-[var(--lk-text)]`}`}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t]} /></svg>
                <span className="hidden sm:block">{label}</span>
                {n > 0 && <span className="absolute right-1 top-0 rounded-full bg-red-500 px-1.5 text-[10px] text-white">{n}</span>}
              </button>
            ))}
          </nav>
          <AppMenu current="linkup" email={email} avatar={<Avatar p={meP} size={34} />} theme={theme} onToggleTheme={toggle} extra={[{ label: "My profile", onClick: openMine }, { label: "Edit profile", onClick: () => go("me") }, { label: "Settings & blocked people", onClick: () => go("settings") }, ...(staff ? [{ label: "Moderation", onClick: () => go("mod") }] : [])]} />
        </div>
      </header>

      <div className="mx-auto max-w-[1128px] px-4 py-6">
        {me && <StatusBanner standing={standing} />}
        {!me ? <p className={muted}>Please sign in to use J-Linkup.</p>
          : fullWidth ? <div className="mx-auto max-w-3xl">{content}</div>
          : (
            <div className="grid gap-6 lg:grid-cols-[225px_minmax(0,1fr)_300px]">
              <aside className="hidden lg:sticky lg:top-20 lg:block lg:self-start"><LeftCard p={meP} stats={stats} onView={openMine} onNetwork={() => go("network")} /></aside>
              <section className="min-w-0">{content}</section>
              <aside className="hidden lg:sticky lg:top-20 lg:block lg:self-start"><RightRail me={me} onUser={openUser} onJobs={() => go("jobs")} /></aside>
            </div>
          )}
      </div>
      {me && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 flex border-t border-[var(--lk-border)] bg-[var(--lk-card)] pb-[env(safe-area-inset-bottom)] sm:hidden">
          {tabs.map(([t, label, n]) => (
            <button key={t} onClick={() => go(t)} className={`relative flex flex-1 flex-col items-center py-2 text-[10px] ${tab === t && !viewing ? "text-[var(--lk-accent)]" : muted}`}>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t]} /></svg>
              {label === "Edit profile" ? "Me" : label}
              {n > 0 && <span className="absolute right-1/4 top-0 rounded-full bg-red-500 px-1.5 text-[10px] text-white">{n}</span>}
            </button>
          ))}
        </nav>
      )}
      {me && tab !== "messages" && <Dock me={me} meP={meP} open={dockOpen} setOpen={setDockOpen} chat={dockChat} setChat={setDockChat} unread={unread} onUser={openUser} />}
    </div>
    </LkCtx.Provider>
  );
}
