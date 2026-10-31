import { createFileRoute } from "@tanstack/react-router";
import JGit from "@/components/JGit";
import Splash from "@/components/Splash";
import { useRequireAuth } from "@/lib/useAuth";

export const Route = createFileRoute("/git")({
  ssr: false,
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }, { title: "J-GIT — J-UniVerse" }, { name: "description", content: "Share code, branches and pull requests." }] }),
  component: GitPage,
});

function GitPage() {
  const ok = useRequireAuth();
  return ok ? <JGit /> : <Splash />;
}
