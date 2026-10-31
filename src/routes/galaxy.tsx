import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import AppMenu, { EmailBadge } from "@/components/AppMenu";
import Galaxy3D from "@/components/Galaxy3D";
import Splash from "@/components/Splash";
import { supabase } from "@/lib/supabase";
import { useRequireAuth } from "@/lib/useAuth";

export const Route = createFileRoute("/galaxy")({
  ssr: false,
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }, { title: "Galaxy — J-UniVerse" }, { name: "description", content: "Fly your ship through the J-UniVerse and land on its planets." }] }),
  component: GalaxyPage,
});

function GalaxyPage() {
  const ok = useRequireAuth();
  const nav = useNavigate();
  const [planet, setPlanet] = useState("");
  const [flash, setFlash] = useState(false);
  const [run, setRun] = useState(0);
  const [email, setEmail] = useState("");
  const busy = useRef(false);

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? "")); }, []);

  const enter = useCallback((name: string) => {
    if (busy.current) return;
    busy.current = true;
    setFlash(true);
    setTimeout(() => {
      if (name === "J-CodeHub") nav({ to: "/git" });
      else if (name === "J-Linkedup") nav({ to: "/linkup" });
      else setPlanet(name);
      setFlash(false);
      busy.current = false;
    }, 450);
  }, [nav]);

  if (!ok) return <Splash />;
  return (
    <main className="dark relative h-screen w-full overflow-hidden font-sans text-foreground">
      {planet ? (
        <div className="flex h-full flex-col items-center bg-flash pt-24 text-flash-foreground">
          <button onClick={() => setPlanet("")} className="absolute left-4 top-4 rounded-full border border-current/30 px-4 py-2 text-sm hover:bg-black/10">← Back to galaxy</button>
          <h1 className="font-display text-4xl font-bold">Welcome to {planet}</h1>
          <p className="mt-3 text-sm opacity-70">This world is coming soon.</p>
        </div>
      ) : (
        <Galaxy3D key={run} onEnter={enter} onGameOver={() => setRun((r) => r + 1)} />
      )}
      <div className="fixed right-4 top-4 z-40"><AppMenu current="galaxy" email={email} avatar={<EmailBadge email={email} size={36} />} /></div>
      {flash && <div className="animate-flash pointer-events-none fixed inset-0 z-50 bg-flash" />}
    </main>
  );
}
