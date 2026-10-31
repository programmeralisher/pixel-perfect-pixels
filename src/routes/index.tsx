import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import Logo from "@/components/Logo";
import Stars from "@/components/Stars";
import { SITE_DESC, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: SITE_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/icon-512.png` },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: `${SITE_URL}/`, name: SITE_NAME, description: SITE_DESC, inLanguage: "en", publisher: { "@id": `${SITE_URL}/#org` } },
    { "@type": "WebApplication", name: SITE_NAME, url: `${SITE_URL}/`, applicationCategory: "SocialNetworkingApplication", operatingSystem: "Any", description: SITE_DESC, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } },
  ],
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: SITE_TITLE }, { name: "description", content: SITE_DESC }],
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(JSON_LD) }],
  }),
  component: Landing,
});

const FEATURES = [
  { name: "J-Linkup", text: "A student network built for your campus. Post updates with photos, follow and connect with classmates, send direct messages, and discover internships and project openings." },
  { name: "J-GIT", text: "A code hub for coursework and projects. Create repositories, work in branches, open pull requests with a readable diff, merge safely, and showcase finished work with a live demo link." },
  { name: "The Galaxy", text: "An optional 3D world to explore. Fly your ship through the J-UniVerse and land on each planet, from the code hub to the student network." },
];

const STEPS = [
  ["Create your account", "Sign up with your university email in under a minute."],
  ["Build your profile", "Add a photo, your skills and your projects so others can find you."],
  ["Share and collaborate", "Post updates, push code, review pull requests and message your team."],
];

const FAQ = [
  ["What is J-UniVerse?", "J-UniVerse is a student platform that combines a professional-style network (J-Linkup) with a code hosting and review tool (J-GIT)."],
  ["Is it free to use?", "Yes. Creating an account and using J-Linkup and J-GIT is free for students."],
  ["Who can join?", "Students sign up with their university email address. Your profile is visible to other members only after you sign in."],
  ["Do I need to know Git?", "You can browse code, review pull requests and manage branches in the browser. To upload from your computer, the built-in guide shows each Git command to copy."],
];

function Landing() {
  const nav = useNavigate();
  // Signed-in visitors skip the landing page and go straight to J-Linkup.
  useEffect(() => {
    import("@/lib/supabase").then(({ supabase }) =>
      supabase.auth.getSession().then(({ data }) => { if (data.session) nav({ to: "/linkup", replace: true }); }),
    );
  }, [nav]);

  return (
    <div className="dark min-h-screen bg-[#0d1117] font-sans text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-3" aria-label="J-UniVerse home">
          <Logo size={40} />
          <span className="font-display text-xl font-bold tracking-widest text-neon-cyan">J-UniVerse</span>
        </Link>
        <nav aria-label="Main"><Link to="/login" className="rounded-lg border border-white/20 px-4 py-2 text-sm font-medium hover:bg-white/10">Sign in</Link></nav>
      </header>

      <main>
        <section className="space-bg relative overflow-hidden">
          <Stars count={90} />
          <div className="relative mx-auto max-w-4xl px-6 py-20 text-center sm:py-28">
            <h1 className="text-4xl font-bold leading-tight sm:text-6xl">Your university network and code hub, in one place</h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-white/70">{SITE_DESC}</p>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <Link to="/login" className="rounded-lg bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-500">Get started free</Link>
              <a href="#features" className="rounded-lg border border-white/20 px-6 py-3 font-semibold hover:bg-white/10">See what&apos;s inside</a>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-center text-3xl font-bold">Everything students need to build and connect</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.name} className="rounded-xl border border-white/10 bg-white/5 p-6">
                <h3 className="text-xl font-semibold">{f.name}</h3>
                <p className="mt-3 text-white/70">{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-white/[0.03] py-20">
          <div className="mx-auto max-w-4xl px-6">
            <h2 className="text-center text-3xl font-bold">How it works</h2>
            <ol className="mt-12 grid gap-8 sm:grid-cols-3">
              {STEPS.map(([t, d], i) => (
                <li key={t}>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 font-bold">{i + 1}</span>
                  <h3 className="mt-4 text-lg font-semibold">{t}</h3>
                  <p className="mt-2 text-white/70">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-6 py-20">
          <h2 className="text-center text-3xl font-bold">Frequently asked questions</h2>
          <div className="mt-10 space-y-3">
            {FAQ.map(([q, a]) => (
              <details key={q} className="rounded-lg border border-white/10 bg-white/5 p-4">
                <summary className="cursor-pointer font-semibold">{q}</summary>
                <p className="mt-3 text-white/70">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-6 py-8 text-center text-sm text-white/50">
        © 2026 {SITE_NAME}. <Link to="/login" className="underline hover:text-white">Sign in</Link>
      </footer>
    </div>
  );
}
