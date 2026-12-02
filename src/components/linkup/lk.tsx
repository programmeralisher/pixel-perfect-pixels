import { supabase } from "@/lib/supabase";
import { SB_URL } from "@/lib/supabase-config";

export type Mini = { username: string; full_name: string | null; headline?: string | null; avatar_url?: string | null } | null;
export type Prof = { id: string; username: string; full_name: string | null; headline: string | null; bio: string | null; skills: string[] | null; github: string | null; avatar_url: string | null; cover_url: string | null; location: string | null; education: string | null; experience: string | null; website: string | null };
export const PROF_COLS = "id, username, full_name, headline, bio, skills, github, avatar_url, cover_url, location, education, experience, website";
export const MINI_COLS = "username, full_name, headline, avatar_url";

// Theme-aware style tokens (colors come from CSS variables set by the Linkup shell)
export const card = "rounded-lg border border-[var(--lk-border)] bg-[var(--lk-card)]";
export const btn = "inline-flex items-center gap-1.5 rounded-full border border-[var(--lk-border)] px-4 py-1 text-sm font-medium text-[var(--lk-text)] hover:bg-[var(--lk-hover)] disabled:opacity-50";
export const btnPrimary = "inline-flex items-center gap-1.5 rounded-full border border-transparent bg-[var(--lk-primary)] px-4 py-1 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50";
export const field = "w-full rounded-md border border-[var(--lk-border)] bg-[var(--lk-input)] px-3 py-2 text-sm text-[var(--lk-text)] outline-none placeholder:text-[var(--lk-muted)] focus:border-[var(--lk-accent)]";
export const muted = "text-[var(--lk-muted)]";
export const link = "text-[var(--lk-accent)] hover:underline";
export const errCls = "mb-4 rounded-md border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-500";

// Turn raw database errors into something a student can understand
export const friendly = (m: string) =>
  /row-level security|permission denied/i.test(m)
    ? "Your account can't do that right now. It may be waiting for approval or suspended, or this person may be unavailable."
    : m;

export const nm = (p: Mini | undefined) => p?.full_name || p?.username || "Student";
export const safe = (u?: string | null) => (u && /^https?:\/\//i.test(u) ? u : "");
// Only images that live in OUR Supabase storage are rendered
export const okImg = (u?: string | null) => !!u && u.startsWith(`${SB_URL}/storage/v1/object/public/`);

export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 2592000) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString();
}

export function Avatar({ p, size = 40 }: { p: Mini | undefined; size?: number }) {
  const url = p?.avatar_url;
  const style = { width: size, height: size, minWidth: size };
  if (okImg(url)) return <img src={url as string} alt="" style={style} className="rounded-full object-cover" />;
  return <div style={{ ...style, fontSize: size * 0.42 }} className="flex items-center justify-center rounded-full bg-[var(--lk-primary)] font-semibold text-white">{nm(p).slice(0, 1).toUpperCase()}</div>;
}

export function Cover({ url, className = "h-32" }: { url?: string | null | undefined; className?: string }) {
  return okImg(url)
    ? <img src={url as string} alt="" className={`${className} w-full object-cover`} />
    : <div className={`${className} w-full bg-gradient-to-r from-[var(--lk-primary)] to-[var(--lk-accent)]`} />;
}

// Images only: resize + compress in the browser before upload
export async function prepImage(file: File, max = 1600): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Only JPG, PNG or WebP images are allowed (no videos).");
  if (file.size > 12 * 1024 * 1024) throw new Error("Image is larger than 12 MB.");
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not process the image."))), "image/jpeg", 0.82));
}

export async function uploadImage(bucket: "avatars" | "post-images" | "covers", uid: string, blob: Blob) {
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw new Error(error.message);
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
