import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import AuthCard from "@/components/AuthCard";
import Logo from "@/components/Logo";
import Stars from "@/components/Stars";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }, { title: "Sign in — J-UniVerse" }, { name: "description", content: "Sign in to J-UniVerse: J-Linkup, J-GIT and the galaxy." }] }),
  component: LoginPage,
});

const FEATURES = [
  ["J-Linkup", "Your student network: posts, connections, messages and opportunities."],
  ["J-GIT", "Share code, branch, review pull requests and showcase projects."],
  ["Galaxy", "Fly through the J-UniVerse and discover each world."],
] as const;

function LoginPage() {
  const nav = useNavigate();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) nav({ to: "/linkup", replace: true }); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === "SIGNED_IN" && s) nav({ to: "/linkup", replace: true }); });
    return () => data.subscription.unsubscribe();
  }, [nav]);

  return (
    <main className="dark min-h-screen bg-[#0d1117] font-sans text-white lg:grid lg:grid-cols-[1.1fr_1fr]">
      <section className="space-bg relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <Stars count={120} />
        <div className="relative flex items-center gap-3"><Logo size={44} /><span className="font-display text-2xl font-bold tracking-widest text-neon-cyan">J-UniVerse</span></div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight">Build. Share. Connect.</h1>
          <p className="mt-4 text-lg text-white/70">The student network and code hub of your university, all in one place.</p>
          <ul className="mt-8 space-y-5">
            {FEATURES.map(([t, d]) => <li key={t}><p className="font-semibold">{t}</p><p className="text-sm text-white/60">{d}</p></li>)}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">© 2026 J-UniVerse</p>
      </section>
      <section className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden"><Logo size={40} /><span className="font-display text-xl font-bold tracking-widest text-neon-cyan">J-UniVerse</span></div>
          <AuthCard />
        </div>
      </section>
    </main>
  );
}
