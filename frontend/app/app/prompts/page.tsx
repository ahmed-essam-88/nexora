"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/lang";
import { Star, Trash2 } from "lucide-react";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";

export default function Prompts() {
  const { t } = useLang();
  const [list, setList] = useState<any[] | null>(null); const [f, setF] = useState({ title: "", content: "", mode: "general" }); const [err, setErr] = useState<string | null>(null);
  const load = () => api("/prompts").then(setList).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  async function add(e: React.FormEvent) { e.preventDefault(); setErr(null); try { await api("/prompts", { body: f }); setF({ title: "", content: "", mode: "general" }); load(); } catch (e: any) { setErr(e.message); } }
  const fav = async (p: any) => { await api(`/prompts/${p.id}`, { method: "PATCH", body: { ...p, favorite: !p.favorite } }); load(); };
  const del = async (p: any) => { await api(`/prompts/${p.id}`, { method: "DELETE" }); load(); };
  const use = async (p: any) => { const c = await api("/conversations", { body: { mode: p.mode } }); sessionStorage.setItem("nexora_prefill", p.content); location.href = `/app/chat?c=${c.id}`; };
  return (
    <div className="space-y-6"><h1 className="text-3xl font-bold">{t("Saved prompts", "برومبتات محفوظة")}</h1><ErrorBox error={err} />
      <form onSubmit={add} className="card space-y-3"><div className="grid gap-3 md:grid-cols-[1fr_160px]"><input aria-label="Title" required className="input" placeholder={t("Title", "العنوان")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <select aria-label="Mode" className="input" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>{["general", "coding", "writing", "research", "data"].map((m) => <option key={m}>{m}</option>)}</select></div>
        <textarea aria-label="Prompt" required className="input" rows={3} placeholder={t("Prompt text", "نص البرومبت")} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} /><button className="btn-primary">{t("Save prompt", "احفظ البرومبت")}</button></form>
      {!list ? <Spinner /> : list.length === 0 ? <Empty title={t("No saved prompts", "مفيش برومبتات محفوظة")} hint={t("Save prompts you reuse, and mark favorites.", "احفظ البرومبتات اللي بتستخدمها كتير، وعلّم المفضلة.")} /> :
        list.map((p) => <div key={p.id} className="card flex items-start gap-3"><button onClick={() => fav(p)} aria-pressed={p.favorite} aria-label="Toggle favorite"><Star className={`h-5 w-5 ${p.favorite ? "fill-yellow-300 text-yellow-300" : "text-slate-500"}`} /></button>
          <div className="min-w-0 flex-1"><p className="font-semibold">{p.title} <span className="badge ml-1">{p.mode}</span></p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-400">{p.content}</p></div>
          <button className="btn-ghost" onClick={() => use(p)}>{t("Use", "استخدم")}</button><button onClick={() => del(p)} aria-label="Delete prompt"><Trash2 className="h-4 w-4 text-slate-500 hover:text-red-400" /></button></div>)}
    </div>
  );
}
