import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "./supabase";

/** Returns true once a signed-in session exists; otherwise sends the visitor to /login. */
export function useRequireAuth() {
  const nav = useNavigate();
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      if (data.session) setOk(true);
      else nav({ to: "/login", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { if (!s) nav({ to: "/login", replace: true }); });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [nav]);
  return ok;
}
