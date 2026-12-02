import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import Feed from "./Feed";
import { ReportButton, rpc } from "./Safety";
import { Avatar, Cover, PROF_COLS, btn, btnPrimary, card, errCls, field, link, muted, nm, prepImage, safe, uploadImage, type Prof } from "./lk";

type Conn = { id: number; requester: string; receiver: string; status: "pending" | "accepted" } | null;

export function ProfileView({ id, me, onBack, onChat, onUser }: { id: string; me: string; onBack: () => void; onChat: (id: string) => void; onUser: (id: string) => void }) {
  const [p, setP] = useState<Prof | null>(null);
  const [following, setFollowing] = useState(false);
  const [followers, setFollowers] = useState(0);
  const [conn, setConn] = useState<Conn>(null);
  const [iBlocked, setIBlocked] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const a = await supabase.from("profiles").select(PROF_COLS).eq("id", id).maybeSingle();
    setP(a.data as Prof | null);
    const b = await supabase.from("follows").select("follower", { count: "exact", head: true }).eq("following", id);
    setFollowers(b.count ?? 0);
    const c = await supabase.from("follows").select("follower").eq("follower", me).eq("following", id);
    setFollowing((c.data ?? []).length > 0);
    const d = await supabase.from("connections").select("id, requester, receiver, status").or(`and(requester.eq.${me},receiver.eq.${id}),and(requester.eq.${id},receiver.eq.${me})`).maybeSingle();
    setConn((d.data as Conn) ?? null);
    const e = await supabase.from("blocks").select("blocked").eq("blocked", id).maybeSingle();
    setIBlocked(!!e.data);
  }, [id, me]);
  useEffect(() => { load(); }, [load]);

  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await q; if (error) setErr(error.message); else load(); };
  const follow = () => run(following ? supabase.from("follows").delete().eq("follower", me).eq("following", id) : supabase.from("follows").insert({ follower: me, following: id }));
  const connect = () => run(supabase.from("connections").insert({ requester: me, receiver: id }));
  const remove = () => conn && run(supabase.from("connections").delete().eq("id", conn.id));
  const block = async () => {
    if (!window.confirm("Block this person? They won't be able to message you or see your posts, and any connection will be removed.")) return;
    try { await rpc("block_user", { p_target: id }); load(); } catch (e: any) { setErr(e.message); }
  };
  const unblock = async () => { try { await rpc("unblock_user", { p_target: id }); load(); } catch (e: any) { setErr(e.message); } };
  const accept = () => conn && run(supabase.from("connections").update({ status: "accepted" }).eq("id", conn.id));

  if (!p) return <p className={muted}>Loading…</p>;
  const gh = p.github ? safe(p.github) || `https://github.com/${p.github.replace(/[^a-zA-Z0-9-]/g, "")}` : "";
  const site = safe(p.website);

  return (
    <>
      <button className={`${btn} mb-4`} onClick={onBack}>← Back</button>
      {err && <p className={errCls}>{err}</p>}
      <div className={`${card} mb-4 overflow-hidden`}>
        <Cover url={p.cover_url} className="h-32 sm:h-44" />
        <div className="p-5 pt-0">
          <div className="relative z-10 -mt-14 mb-3 inline-block rounded-full border-4 border-[var(--lk-card)] bg-[var(--lk-card)]"><Avatar p={p} size={104} /></div>
          <h2 className="text-2xl font-semibold">{nm(p)}</h2>
          {p.headline && <p>{p.headline}</p>}
          <p className={`mt-1 text-xs ${muted}`}>@{p.username}{p.location ? ` · ${p.location}` : ""} · {followers} followers</p>
          {id !== me && iBlocked && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className={`text-sm ${muted}`}>You blocked this person.</span>
              <button className={btn} onClick={unblock}>Unblock</button>
            </div>
          )}
          {id !== me && !iBlocked && (
            <div className="mt-4 flex flex-wrap gap-2">
              {!conn && <button className={btnPrimary} onClick={connect}>Connect</button>}
              {conn?.status === "pending" && conn.requester === me && <button className={btn} onClick={remove}>Pending · Withdraw</button>}
              {conn?.status === "pending" && conn.receiver === me && <><button className={btnPrimary} onClick={accept}>Accept</button><button className={btn} onClick={remove}>Ignore</button></>}
              {conn?.status === "accepted" && <button className={btn} onClick={() => window.confirm("Remove this connection?") && remove()}>✓ Connected</button>}
              <button className={btn} onClick={follow}>{following ? "Following ✓" : "Follow"}</button>
              <button className={btn} onClick={() => onChat(id)}>✉ Message</button>
              <button className={btn} onClick={block}>Block</button>
              <ReportButton kind="profile" targetId={id} targetUser={id} />
            </div>
          )}
        </div>
      </div>
      {(p.bio || p.experience || p.education || (p.skills?.length ?? 0) > 0 || gh || site) && (
        <div className={`${card} mb-4 space-y-4 p-5`}>
          {p.bio && <Section title="About">{p.bio}</Section>}
          {p.experience && <Section title="Experience">{p.experience}</Section>}
          {p.education && <Section title="Education">{p.education}</Section>}
          {(p.skills?.length ?? 0) > 0 && (
            <div><h3 className="mb-2 font-semibold">Skills</h3><div className="flex flex-wrap gap-2">{p.skills?.map((s) => <span key={s} className="rounded-full border border-[var(--lk-border)] px-3 py-0.5 text-xs">{s}</span>)}</div></div>
          )}
          <div className="flex gap-4 text-sm">{gh && <a className={link} href={gh} target="_blank" rel="noreferrer">GitHub ↗</a>}{site && <a className={link} href={site} target="_blank" rel="noreferrer">Website ↗</a>}</div>
        </div>
      )}
      <h3 className="mb-2 font-semibold">Activity</h3>
      <Feed me={me} authorId={id} onUser={onUser} />
    </>
  );
}

function Section({ title, children }: { title: string; children: string }) {
  return <div><h3 className="mb-1 font-semibold">{title}</h3><p className="whitespace-pre-wrap text-sm">{children}</p></div>;
}

export function MyProfile({ me, email, onChanged }: { me: string; email: string; onChanged?: () => void }) {
  const [f, setF] = useState({ username: "", full_name: "", headline: "", location: "", bio: "", experience: "", education: "", github: "", website: "" });
  const [skills, setSkills] = useState<string[]>([]);
  const [skill, setSkill] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const pickCover = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase.from("profiles").select(PROF_COLS).eq("id", me).maybeSingle().then(({ data }) => {
      const d = data as Prof | null;
      const gen = (email.split("@")[0] ?? "user").toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + me.replace(/-/g, "").slice(0, 4);
      setF({ username: d?.username ?? gen, full_name: d?.full_name ?? "", headline: d?.headline ?? "", location: d?.location ?? "", bio: d?.bio ?? "", experience: d?.experience ?? "", education: d?.education ?? "", github: d?.github ?? "", website: d?.website ?? "" });
      setSkills(d?.skills ?? []);
      setAvatar(d?.avatar_url ?? null);
      setCover(d?.cover_url ?? null);
    });
  }, [me, email]);

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const addSkill = () => {
    const s = skill.trim().replace(/,$/, "").slice(0, 30);
    if (s && !skills.includes(s) && skills.length < 20) setSkills([...skills, s]);
    setSkill("");
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setMsg("Uploading…");
    try {
      const url = await uploadImage("avatars", me, await prepImage(file, 512));
      const { error } = await supabase.from("profiles").upsert({ id: me, username: f.username, avatar_url: url });
      if (error) throw new Error(error.message);
      setAvatar(url); setMsg("Profile picture updated ✓"); onChanged?.();
    } catch (e: any) { setMsg(e.message); }
  };

  const uploadCover = async (file: File | undefined, remove = false) => {
    if (!file && !remove) return;
    setMsg(remove ? "Removing…" : "Uploading cover…");
    try {
      const url = remove || !file ? null : await uploadImage("covers", me, await prepImage(file, 1600));
      const { error } = await supabase.from("profiles").upsert({ id: me, username: f.username, cover_url: url });
      if (error) throw new Error(error.message);
      setCover(url); setMsg(remove ? "Cover removed ✓" : "Cover updated ✓"); onChanged?.();
    } catch (e: any) { setMsg(e.message); }
  };

  const save = async () => {
    const n = (s: string) => s.trim() || null;
    const { error } = await supabase.from("profiles").upsert({ id: me, username: f.username.trim(), full_name: n(f.full_name), headline: n(f.headline), location: n(f.location), bio: n(f.bio), experience: n(f.experience), education: n(f.education), github: n(f.github), website: n(f.website), skills });
    setMsg(error ? error.message : "Saved ✓");
    if (!error) onChanged?.();
  };

  return (
    <div className={`${card} space-y-3 p-5`}>
      <h2 className="text-lg font-semibold">Edit profile</h2>
      <div className="relative mb-14 overflow-visible">
        <Cover url={cover} className="h-32 rounded-md" />
        <div className="absolute -bottom-12 left-4 z-10 rounded-full border-4 border-[var(--lk-card)] bg-[var(--lk-card)]"><Avatar p={{ username: f.username, full_name: f.full_name, avatar_url: avatar }} size={96} /></div>
      </div>
      <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={pickCover} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { uploadCover(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="flex flex-wrap gap-2">
        <button className={btn} onClick={() => pick.current?.click()}>Change profile photo</button>
        <button className={btn} onClick={() => pickCover.current?.click()}>Change cover photo</button>
        {cover && <button className={btn} onClick={() => uploadCover(undefined, true)}>Remove cover</button>}
      </div>
      <input value={f.full_name} onChange={set("full_name")} placeholder="Full name" className={field} />
      <input value={f.headline} onChange={set("headline")} placeholder="Headline (e.g. CS student · React · Python)" className={field} />
      <input value={f.location} onChange={set("location")} placeholder="Location (e.g. Hyderabad, Sindh)" className={field} />
      <textarea value={f.bio} onChange={set("bio")} rows={3} placeholder="About me" className={field} />
      <textarea value={f.experience} onChange={set("experience")} rows={3} placeholder="Experience (projects, internships…)" className={field} />
      <textarea value={f.education} onChange={set("education")} rows={2} placeholder="Education" className={field} />
      <div>
        <div className="mb-2 flex flex-wrap gap-2">{skills.map((s) => <span key={s} className="rounded-full border border-[var(--lk-border)] px-3 py-0.5 text-xs">{s} <button onClick={() => setSkills(skills.filter((x) => x !== s))}>×</button></span>)}</div>
        <div className="flex gap-2">
          <input value={skill} onChange={(e) => setSkill(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addSkill(); } }} placeholder="Add a skill and press Enter" className={field} />
          <button className={btn} onClick={addSkill}>Add</button>
        </div>
      </div>
      <input value={f.github} onChange={set("github")} placeholder="GitHub username or link" className={field} />
      <input value={f.website} onChange={set("website")} placeholder="Website / portfolio (https://…)" className={field} />
      <input value={f.username} onChange={set("username")} placeholder="Username" className={field} />
      <div className="flex items-center gap-3"><button className={btnPrimary} onClick={save}>Save</button><span className={`text-sm ${muted}`}>{msg}</span></div>
    </div>
  );
}
