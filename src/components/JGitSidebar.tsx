import { useEffect, useMemo, useState, type ReactNode } from "react";
import { api, type Repo } from "./jgit-shared";

export type SideActive = "mine" | "explore" | "profile" | "repo";

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const I = {
  home: icon("M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"),
  explore: icon("M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z"),
  user: icon("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"),
  search: icon("M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3"),
  repo: icon("M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"),
};

export default function JGitSidebar({ token, active, current, onMine, onExplore, onProfile, onOpenRepo }: {
  token: string;
  active: SideActive;
  current: string;
  onMine: () => void;
  onExplore: () => void;
  onProfile: () => void;
  onOpenRepo: (r: Repo) => void;
}) {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [q, setQ] = useState("");
  const [find, setFind] = useState(false);

  useEffect(() => {
    if (token) {
      api<Repo[]>("/user/repos?limit=50", token)
        .then((l) => setRepos([...l].sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at))))
        .catch(() => setRepos([]));
    } else {
      api<{ data: Repo[] }>("/repos/search?limit=10&sort=updated&order=desc&is_private=false", token).then((r) => setRepos(r.data)).catch(() => setRepos([]));
    }
  }, [token]);

  const shown = useMemo(() => repos.filter((r) => r.full_name.toLowerCase().includes(q.toLowerCase())).slice(0, 12), [repos, q]);

  const item = (on: boolean, label: string, ic: ReactNode, click: () => void) => (
    <button onClick={click} className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-[#161b22] ${on ? "bg-[#161b22] font-semibold" : "text-[#c9d1d9]"}`}>
      {ic}{label}
    </button>
  );

  return (
    <nav className="space-y-1 p-3 text-[#e6edf3]" aria-label="J-GIT navigation">
      {item(active === "mine", "Home", I.home, onMine)}
      {item(active === "explore", "Explore", I.explore, onExplore)}
      {token && item(active === "profile", "My profile", I.user, onProfile)}
      <div className="my-3 border-t border-[#30363d]" />
      <div className="flex items-center justify-between px-3 pb-1">
        <span className="text-xs font-semibold text-[#8b949e]">{token ? "Top repositories" : "Recent projects"}</span>
        <button onClick={() => { setFind(!find); setQ(""); }} aria-label="Find a repository" className="text-[#8b949e] hover:text-[#e6edf3]">{I.search}</button>
      </div>
      {find && (
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a repository…" className="mb-1 w-full rounded-md border border-[#30363d] bg-[#0d1117] px-3 py-1.5 text-sm outline-none placeholder:text-[#6e7681] focus:border-[#2f81f7]" />
      )}
      {shown.length === 0 && <p className="px-3 py-2 text-xs text-[#6e7681]">{repos.length === 0 ? "No repositories yet." : "No match."}</p>}
      {shown.map((r) => (
        <button key={r.full_name} onClick={() => onOpenRepo(r)} className={`flex w-full items-start gap-2 rounded-md px-3 py-1.5 text-left text-sm hover:bg-[#161b22] ${current === r.full_name ? "bg-[#161b22] font-semibold" : "text-[#c9d1d9]"}`}>
          <span className="mt-0.5 text-[#8b949e]">{I.repo}</span>
          <span className="min-w-0 break-words">{r.full_name}</span>
        </button>
      ))}
    </nav>
  );
}
