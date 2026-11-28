"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";

export type Me = { id: number; email: string; name: string; role: "user" | "premium" | "admin"; email_verified: boolean; bio: string; preferences: any;
  usage: { plan: { code: string; name: string }; messages: { used: number; limit: number }; images: { used: number; limit: number }; storage: { used_bytes: number; limit_bytes: number } } };

const Ctx = createContext<{ me: Me | null; loading: boolean; refresh: () => Promise<void>; logout: () => Promise<void> }>({ me: null, loading: true, refresh: async () => {}, logout: async () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try { setMe(await api<Me>("/auth/me")); } catch { setMe(null); } finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const logout = useCallback(async () => { try { await api("/auth/logout", { method: "POST" }); } catch {} setMe(null); window.location.href = "/"; }, []);
  return <Ctx.Provider value={{ me, loading, refresh, logout }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
