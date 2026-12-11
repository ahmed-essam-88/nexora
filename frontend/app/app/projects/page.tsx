"use client";
import Link from "next/link";
import { useLang } from "@/lib/lang";
import { useEffect, useState } from "react";
import { FolderKanban, Trash2 } from "lucide-react";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";

export default function Projects() {
  const { t } = useLang();
  const [list, setList] = useState<any[] | null>(null); const [name, setName] = useState(""); const [desc, setDesc] = useState(""); const [err, setErr] = useState<string | null>(null);
  const load = () => api("/projects").then(setList).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  async function add(e: React.FormEvent) { e.preventDefault(); setErr(null); try { await api("/projects", { body: { name, description: desc } }); setName(""); setDesc(""); load(); } catch (e: any) { setErr(e.message); } }
  async function del(id: number) { if (confirm(t("Delete this project? Conversations and files are kept.", "تحذف المشروع؟ المحادثات والملفات هتفضل محفوظة."))) { await api(`/projects/${id}`, { method: "DELETE" }); load(); } }
  async function newChat(id: number) { const c = await api("/conversations", { body: { project_id: id } }); location.href = `/app/chat?c=${c.id}`; }
  return (
    <div className="space-y-6"><h1 className="text-3xl font-bold">{t("Projects", "المشاريع")}</h1><ErrorBox error={err} />
      <form onSubmit={add} className="card flex flex-wrap gap-3"><input aria-label="Project name" required className="input flex-1" placeholder={t("Project name", "اسم المشروع")} value={name} onChange={(e) => setName(e.target.value)} /><input aria-label="Description" className="input flex-[2]" placeholder={t("Description (optional)", "وصف (اختياري)")} value={desc} onChange={(e) => setDesc(e.target.value)} /><button className="btn-primary">{t("Create project", "اعمل مشروع")}</button></form>
      {!list ? <Spinner /> : list.length === 0 ? <Empty title={t("No projects yet", "مفيش مشاريع لسه")} hint={t("Projects keep related chats and files together.", "المشاريع بتلم المحادثات والملفات المرتبطة مع بعض.")} /> :
        <div className="grid gap-4 md:grid-cols-2">{list.map((p) => <div key={p.id} className="card"><div className="flex items-start justify-between"><h2 className="flex items-center gap-2 text-lg font-semibold"><FolderKanban className="h-5 w-5 text-neon-soft" />{p.name}</h2><button onClick={() => del(p.id)} aria-label={`Delete ${p.name}`}><Trash2 className="h-4 w-4 text-slate-500 hover:text-red-400" /></button></div>
          <p className="my-2 text-sm text-slate-400">{p.description || t("No description", "مفيش وصف")}</p><p className="mb-3 text-xs text-slate-500">{p.conversations} {t("conversations", "محادثة")} · {p.files} {t("files", "ملف")}</p>
          <div className="flex gap-2"><button className="btn-primary" onClick={() => newChat(p.id)}>{t("New chat", "محادثة جديدة")}</button><Link className="btn-ghost" href="/app/files">{t("Files", "الملفات")}</Link></div></div>)}</div>}
    </div>
  );
}
