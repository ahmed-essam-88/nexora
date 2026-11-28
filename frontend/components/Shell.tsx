"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, CreditCard, FileText, FolderKanban, LayoutDashboard, LogOut, Menu, MessageSquare, Search, Settings, Shield, Star, X } from "lucide-react";
import { Logo, Spinner } from "./ui";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";

const nav = [
  ["/app", "Dashboard", LayoutDashboard], ["/app/chat", "Chat", MessageSquare], ["/app/files", "Files and data", FileText],
  ["/app/projects", "Projects", FolderKanban], ["/app/prompts", "Saved prompts", Star], ["/app/search", "Search", Search],
  ["/app/notifications", "Notifications", Bell], ["/app/billing", "Billing", CreditCard], ["/app/settings", "Settings", Settings],
] as const;

export default function Shell({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { me, loading, logout } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  useEffect(() => { if (!loading && !me) router.replace("/login"); }, [loading, me, router]);
  useEffect(() => { if (me) api("/notifications").then((r) => setUnread(r.unread)).catch(() => {}); }, [me, path]);
  useEffect(() => setOpen(false), [path]);
  if (loading || !me) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>;
  if (admin && me.role !== "admin") return <div className="flex min-h-screen flex-col items-center justify-center gap-3"><p>Administrator access required.</p><Link className="btn-primary" href="/app">Back to workspace</Link></div>;
  const items = [...nav, ...(me.role === "admin" ? ([["/admin", "Admin", Shield]] as const) : [])];
  return (
    <div className="flex min-h-screen">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-white/5 bg-ink-900/95 p-4 backdrop-blur transition md:static md:translate-x-0 ${open ? "" : "-translate-x-full"}`}>
        <div className="mb-6 flex items-center justify-between"><Link href="/"><Logo /></Link><button className="md:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button></div>
        <nav className="space-y-1" aria-label="Workspace">
          {items.map(([href, label, Icon]) => {
            const active = href === "/app" ? path === "/app" : path.startsWith(href);
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${active ? "bg-neon/20 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}{label === "Notifications" && unread > 0 && <span className="ml-auto rounded-full bg-neon px-2 text-xs text-ink-950">{unread}</span>}</Link>;
          })}
        </nav>
        <div className="absolute inset-x-4 bottom-4 rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
          <p className="truncate font-medium text-white">{me.name || me.email}</p>
          <p className="truncate text-slate-400">{me.email}</p>
          <p className="mt-1"><span className="badge">{me.role}</span> <span className="badge">{me.usage.plan.name}</span></p>
          <button onClick={logout} className="btn-ghost mt-3 w-full"><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center gap-3 border-b border-white/5 px-4 py-3 md:hidden"><button onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-6 w-6" /></button><Logo /></header>
        <main id="main" className="mx-auto max-w-6xl p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
