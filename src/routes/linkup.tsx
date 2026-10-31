import { createFileRoute } from "@tanstack/react-router";
import Linkup from "@/components/Linkup";
import Splash from "@/components/Splash";
import { useRequireAuth } from "@/lib/useAuth";

export const Route = createFileRoute("/linkup")({
  ssr: false,
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }, { title: "J-Linkup — J-UniVerse" }, { name: "description", content: "Posts, connections, messages and opportunities for students." }] }),
  component: LinkupPage,
});

function LinkupPage() {
  const ok = useRequireAuth();
  return ok ? <Linkup /> : <Splash />;
}
