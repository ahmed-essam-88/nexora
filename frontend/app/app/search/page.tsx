"use client";
import Link from "next/link";
import { useLang } from "@/lib/lang";
import { useState } from "react";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";

export default function SearchPage() {
  const { t } = useLang();
  const [q, setQ] = useState(""); const [res, setRes] = useState<any[] | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) { e.preventDefault(); setBusy(true); setErr(null); try { setRes((await api(`/search?q=${encodeURIComponent(q)}`)).results); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } }
  return (
    <div className="space-y-6"><h1 className="text-3xl font-bold">{t("Search conversations", "ابحث في المحادثات")}</h1>
      <form onSubmit={go} className="card flex gap-3"><input aria-label="Search" className="input" placeholder={t("Search all your messages...", "ابحث في كل رسايلك...")} value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn-primary" disabled={q.trim().length < 2}>{t("Search", "بحث")}</button></form>
      <ErrorBox error={err} />{busy && <Spinner label="Searching" />}
      {res && (res.length === 0 ? <Empty title={t("No matches", "مفيش نتايج")} hint={t("Try different words.", "جرّب كلمات تانية.")} /> : res.map((r, i) => <Link key={i} href={`/app/chat?c=${r.conversation_id}`} className="card block hover:border-neon/40"><p className="font-semibold">{r.title} <span className="badge ml-1">{r.kind === "title" ? "title" : r.role}</span></p><p className="mt-1 text-sm text-slate-400">...{r.snippet}...</p></Link>))}
    </div>
  );
}
