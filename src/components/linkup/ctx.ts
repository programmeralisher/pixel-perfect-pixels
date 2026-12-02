import { createContext, useContext } from "react";

export type Standing = { role: "user" | "moderator" | "admin"; status: "active" | "pending" | "suspended" | "banned"; reason: string | null; until: string | null };
export const DEFAULT_STANDING: Standing = { role: "user", status: "active", reason: null, until: null };

type Lk = { me: string; standing: Standing; staff: boolean; admin: boolean };
export const LkCtx = createContext<Lk>({ me: "", standing: DEFAULT_STANDING, staff: false, admin: false });
export const useLk = () => useContext(LkCtx);
