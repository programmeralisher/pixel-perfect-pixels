import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Avatar, MINI_COLS, ago, btn, btnPrimary, card, errCls, field, friendly, link, muted, nm, okImg, prepImage, safe, uploadImage, type Mini } from "./lk";
import { useLk } from "./ctx";
import { ReportButton, staffRemove } from "./Safety";

type Post = { id: number; body: string; link: string | null; images: string[] | null; created_at: string; author: string; profiles: Mini; post_likes: { user_id: string }[]; comments: { count: number }[] };
type Cmt = { id: number; body: string; created_at: string; author: string; profiles: Mini };
const NONE = "00000000-0000-0000-0000-000000000000";

export default function Feed({ me, authorId, onUser, meP }: { me: string; authorId?: string; onUser: (id: string) => void; meP?: Mini }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [filter, setFilter] = useState<"all" | "following">("all");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [err, setErr] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const { staff } = useLk();

  const load = useCallback(async () => {
    let q = supabase.from("posts").select(`id, body, link, images, created_at, author, profiles!posts_author_fkey(${MINI_COLS}), post_likes(user_id), comments(count)`).order("created_at", { ascending: false }).limit(50);
    if (authorId) q = q.eq("author", authorId);
    else if (filter === "following") {
      const { data: f } = await supabase.from("follows").select("following").eq("follower", me);
      const ids = ((f ?? []) as { following: string }[]).map((x) => x.following);
      q = q.in("author", ids.length ? ids : [NONE]);
    }
    const { data, error } = await q;
    if (error) setErr(error.message); else setPosts((data ?? []) as unknown as Post[]);
  }, [filter, me, authorId]);
  useEffect(() => { load(); }, [load]);

  const addFiles = (list: FileList | null) => {
    setErr("");
    const next = [...files, ...Array.from(list ?? [])].slice(0, 4);
    const bad = next.find((f) => !/^image\/(jpeg|png|webp)$/.test(f.type));
    if (bad) return setErr("Only JPG, PNG or WebP images are allowed (no videos).");
    setFiles(next);
  };

  const post = async () => {
    setBusy(true); setErr("");
    try {
      const images: string[] = [];
      for (const f of files) images.push(await uploadImage("post-images", me, await prepImage(f)));
      const { error } = await supabase.from("posts").insert({ author: me, body: text.trim(), link: safe(url) || null, images });
      if (error) throw new Error(error.message);
      setText(""); setUrl(""); setFiles([]); setExpanded(false);
      await load();
    } catch (e: any) { setErr(friendly(e.message)); }
    setBusy(false);
  };

  const like = async (p: Post) => {
    const liked = p.post_likes.some((l) => l.user_id === me);
    const { error } = liked ? await supabase.from("post_likes").delete().eq("post_id", p.id).eq("user_id", me) : await supabase.from("post_likes").insert({ post_id: p.id, user_id: me });
    if (error) setErr(error.message); else load();
  };

  const del = async (p: Post) => {
    if (!window.confirm("Delete this post?")) return;
    const { error } = await supabase.from("posts").delete().eq("id", p.id);
    if (error) return setErr(error.message);
    const paths = (p.images ?? []).filter(okImg).map((u) => u.split("/object/public/post-images/")[1]).filter((x): x is string => !!x);
    if (paths.length) await supabase.storage.from("post-images").remove(paths);
    load();
  };

  return (
    <>
      <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      {!authorId && !expanded && (
        <div className={`${card} mb-4 p-4`}>
          <div className="flex items-center gap-3">
            <Avatar p={meP} size={48} />
            <button onClick={() => setExpanded(true)} className="flex-1 rounded-full border border-[var(--lk-border)] px-5 py-3 text-left text-sm font-medium text-[var(--lk-muted)] hover:bg-[var(--lk-hover)]">Start a post</button>
          </div>
          <div className="mt-2 flex justify-around">
            <button className={`${btn} border-transparent`} onClick={() => { setExpanded(true); setTimeout(() => pick.current?.click(), 0); }}>🖼 Photo</button>
            <button className={`${btn} border-transparent`} onClick={() => setExpanded(true)}>✍ Write</button>
          </div>
        </div>
      )}
      {!authorId && expanded && (
        <div className={`${card} mb-4 space-y-3 p-4`}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} placeholder="Share a project, achievement or question…" className={field} />
          {files.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {files.map((f, i) => (
                <div key={i} className="relative">
                  <img src={URL.createObjectURL(f)} alt="" className="h-20 w-20 rounded-md object-cover" />
                  <button onClick={() => setFiles(files.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 h-5 w-5 rounded-full bg-black/70 text-xs text-white">×</button>
                </div>
              ))}
            </div>
          )}
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link (optional, https://…)" className={field} />
          <div className="flex items-center gap-2">
            <button className={btn} disabled={files.length >= 4} onClick={() => pick.current?.click()}>🖼 Add photos ({files.length}/4)</button>
            <button className={`${btn} ml-auto`} onClick={() => setExpanded(false)}>Cancel</button>
            <button className={btnPrimary} disabled={busy || !text.trim()} onClick={post}>{busy ? "Posting…" : "Post"}</button>
          </div>
        </div>
      )}
      {!authorId && (
        <div className="mb-4 flex gap-2">
          {(["all", "following"] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={`${btn} capitalize ${filter === f ? "!border-[var(--lk-accent)]" : ""}`}>{f}</button>)}
        </div>
      )}
      {err && <p className={errCls}>{err}</p>}
      <div className="space-y-3">
        {posts.length === 0 && <p className={`text-center text-sm ${muted}`}>No posts yet.</p>}
        {posts.map((p) => {
          const imgs = (p.images ?? []).filter(okImg);
          return (
            <div key={p.id} className={`${card} p-4`}>
              <div className="mb-3 flex items-center gap-3">
                <button onClick={() => onUser(p.author)}><Avatar p={p.profiles} /></button>
                <div className="min-w-0">
                  <button className={`block font-semibold ${link}`} onClick={() => onUser(p.author)}>{nm(p.profiles)}</button>
                  <span className={`block truncate text-xs ${muted}`}>{p.profiles?.headline ? `${p.profiles.headline} · ` : ""}{ago(p.created_at)}</span>
                </div>
              </div>
              <p className="whitespace-pre-wrap text-sm">{p.body}</p>
              {safe(p.link) && <a href={safe(p.link)} target="_blank" rel="noreferrer" className={`mt-2 block truncate text-sm ${link}`}>{p.link}</a>}
              {imgs.length > 0 && (
                <div className={`mt-3 grid gap-1 ${imgs.length > 1 ? "grid-cols-2" : ""}`}>
                  {imgs.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" loading="lazy" className="max-h-96 w-full rounded-md object-cover" /></a>)}
                </div>
              )}
              <div className="mt-3 flex gap-2">
                <button className={btn} onClick={() => like(p)}>{p.post_likes.some((l) => l.user_id === me) ? "♥" : "♡"} {p.post_likes.length}</button>
                <button className={btn} onClick={() => setOpen(open === p.id ? null : p.id)}>💬 {p.comments[0]?.count ?? 0}</button>
                <span className="ml-auto flex gap-2">
                  {p.author === me && <button className={btn} onClick={() => del(p)}>Delete</button>}
                  {p.author !== me && <ReportButton kind="post" targetId={String(p.id)} targetUser={p.author} />}
                  {staff && p.author !== me && <button className={btn} onClick={async () => { const e = await staffRemove("post", p.id); if (e && e !== "cancelled") setErr(e); else if (!e) load(); }}>Remove (mod)</button>}
                </span>
              </div>
              {open === p.id && <Comments postId={p.id} me={me} onUser={onUser} onChange={load} />}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Comments({ postId, me, onUser, onChange }: { postId: number; me: string; onUser: (id: string) => void; onChange: () => void }) {
  const [list, setList] = useState<Cmt[]>([]);
  const [text, setText] = useState("");
  const { staff } = useLk();
  const load = useCallback(() => {
    supabase.from("comments").select(`id, body, created_at, author, profiles!comments_author_fkey(${MINI_COLS})`).eq("post_id", postId).order("created_at").then(({ data }) => setList((data ?? []) as unknown as Cmt[]));
  }, [postId]);
  useEffect(load, [load]);
  const add = async () => {
    const { error } = await supabase.from("comments").insert({ post_id: postId, author: me, body: text.trim() });
    if (!error) { setText(""); load(); onChange(); }
  };
  const del = async (id: number) => { await supabase.from("comments").delete().eq("id", id); load(); onChange(); };
  return (
    <div className="mt-3 space-y-3 border-t border-[var(--lk-border)] pt-3">
      {list.map((c) => (
        <div key={c.id} className="flex gap-2 text-sm">
          <button onClick={() => onUser(c.author)}><Avatar p={c.profiles} size={30} /></button>
          <div className="min-w-0 flex-1 rounded-lg bg-[var(--lk-hover)] px-3 py-2">
            <button className={`font-semibold ${link}`} onClick={() => onUser(c.author)}>{nm(c.profiles)}</button>
            <span className={`ml-2 text-xs ${muted}`}>{ago(c.created_at)}</span>
            {c.author === me && <button className={`ml-2 text-xs ${muted}`} onClick={() => del(c.id)}>delete</button>}
            {c.author !== me && <span className="ml-2"><ReportButton kind="comment" targetId={String(c.id)} targetUser={c.author} subtle /></span>}
            {staff && c.author !== me && <button className={`ml-2 text-xs ${muted}`} onClick={async () => { const e = await staffRemove("comment", c.id); if (!e) { load(); onChange(); } }}>remove (mod)</button>}
            <p className="whitespace-pre-wrap">{c.body}</p>
          </div>
        </div>
      ))}
      <div className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a comment…" maxLength={1000} className={field} />
        <button className={btnPrimary} disabled={!text.trim()} onClick={add}>Send</button>
      </div>
    </div>
  );
}
