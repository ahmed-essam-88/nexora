"use client";
import Link from "next/link";
import { Logo } from "./ui";
import { useAuth } from "@/lib/auth";

export function PublicNav() {
  const { me } = useAuth();
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/70 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3" aria-label="Main">
        <Link href="/" aria-label="NEXORA home"><Logo /></Link>
        <div className="flex items-center gap-1 text-sm">
          <Link className="btn-ghost border-0 bg-transparent" href="/pricing">Pricing</Link>
          <Link className="btn-ghost border-0 bg-transparent" href="/docs">Docs</Link>
          {me ? <Link className="btn-primary" href="/app">Open workspace</Link> : <>
            <Link className="btn-ghost" href="/login">Sign in</Link>
            <Link className="btn-primary" href="/register">Get started</Link></>}
        </div>
      </nav>
    </header>
  );
}
export function Footer() {
  return <footer className="mt-24 border-t border-white/5 py-8 text-center text-sm text-slate-500">NEXORA, self-hosted and open source. You own your data, your models and your revenue.</footer>;
}
