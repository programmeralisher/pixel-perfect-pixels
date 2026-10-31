import { useState } from "react";
import { supabase } from "@/lib/supabase";

// Show the Google button only after Google login is configured in Supabase (set VITE_GOOGLE_LOGIN=true)
const GOOGLE = (((import.meta as any).env?.["VITE_GOOGLE_LOGIN"] as string | undefined) ?? "") === "true";
const field = "w-full rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-blue-400";

export default function AuthCard() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/login` } });
    if (error) setMsg(error.message);
  };

  const submit = async () => {
    setBusy(true);
    setMsg("");
    const res = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/login`, data: { full_name: name.trim() } } });
    setBusy(false);
    if (res.error) return setMsg(res.error.message);
    if (mode === "up" && !res.data.session) setMsg("Account created. Check your email to confirm it, then sign in.");
  };

  return (
    <div>
      <h2 className="text-2xl font-semibold text-white">{mode === "in" ? "Welcome back" : "Create your account"}</h2>
      <p className="mb-6 mt-1 text-sm text-white/60">{mode === "in" ? "Sign in to continue to J-UniVerse." : "Join your university network in a minute."}</p>
      {GOOGLE && (
        <>
          <button onClick={google} className="flex w-full items-center justify-center gap-3 rounded-lg bg-white px-4 py-3 text-sm font-medium text-gray-800 hover:bg-gray-100">
            <svg viewBox="0 0 48 48" className="h-5 w-5"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
            Continue with Google
          </button>
          <div className="my-5 flex items-center gap-3 text-xs text-white/40"><span className="h-px flex-1 bg-white/10" />or<span className="h-px flex-1 bg-white/10" /></div>
        </>
      )}
      <div className="space-y-3">
        {mode === "up" && <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className={field} />}
        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="University email" className={field} />
        <input value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && email && password) submit(); }} type="password" placeholder="Password (min 6 characters)" className={field} />
        <button disabled={busy || !email || !password} onClick={submit} className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
          {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
        </button>
      </div>
      {msg && <p className="mt-4 rounded-lg border border-white/15 bg-white/5 p-3 text-sm text-white/80">{msg}</p>}
      <p className="mt-6 text-center text-sm text-white/60">
        {mode === "in" ? "New here?" : "Already have an account?"}{" "}
        <button className="font-semibold text-blue-400 hover:underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }}>{mode === "in" ? "Create an account" : "Sign in"}</button>
      </p>
    </div>
  );
}
