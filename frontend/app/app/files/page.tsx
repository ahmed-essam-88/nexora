"use client";
import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/lang";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FileText, ImageIcon, Trash2, Upload } from "lucide-react";
import { Empty, ErrorBox, Spinner, Success } from "@/components/ui";
import { api, fmtBytes } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Files() {
  const { t } = useLang();
  const { refresh } = useAuth();
  const [files, setFiles] = useState<any[] | null>(null); const [sel, setSel] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [q, setQ] = useState(""); const [ans, setAns] = useState<any>(null); const [charts, setCharts] = useState<any[] | null>(null);
  const [stats, setStats] = useState<any>(null); const [img, setImg] = useState(""); const [projects, setProjects] = useState<any[]>([]); const [proj, setProj] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const load = () => api("/files").then(setFiles).catch((e) => setErr(e.message));
  useEffect(() => { load(); api("/projects").then(setProjects).catch(() => {}); }, []);

  async function upload(list: FileList | null) {
    if (!list?.length) return; setErr(null); setOk(null); setBusy(true);
    try { for (const f of Array.from(list)) { const fd = new FormData(); fd.append("file", f); if (proj) fd.append("project_id", proj); await api("/files", { form: fd }); }
      setOk(t("Upload complete", "الرفع خلص")); await load(); refresh(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  async function open(f: any) {
    setSel(null); setAns(null); setCharts(null); setStats(null); setErr(null);
    try { setSel(await api(`/files/${f.id}`));
      if (f.kind === "csv" || f.kind === "xlsx") { api(`/files/${f.id}/charts`).then((r) => setCharts(r.charts)).catch((e) => setErr(e.message)); api(`/files/${f.id}/analysis`).then(setStats).catch(() => {}); }
    } catch (e: any) { setErr(e.message); }
  }
  async function ask(e: React.FormEvent) { e.preventDefault(); setBusy(true); setErr(null); setAns(null); try { setAns(await api(`/files/${sel.id}/ask`, { body: { question: q } })); refresh(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } }
  async function summarize() {
    setBusy(true); setErr(null);
    try { const { job_id } = await api(`/files/${sel.id}/summarize`, { method: "POST" });
      for (let i = 0; i < 300; i++) { const j = await api(`/jobs/${job_id}`); if (j.status === "done") { setSel({ ...sel, summary: j.result }); load(); break; } if (j.status === "failed") throw new Error(j.error); await new Promise((r) => setTimeout(r, 2000)); }
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  async function del(f: any) { if (!confirm(t(`Delete ${f.filename}?`, `تحذف ${f.filename}؟`))) return; await api(`/files/${f.id}`, { method: "DELETE" }); if (sel?.id === f.id) setSel(null); load(); refresh(); }
  async function genImage(e: React.FormEvent) { e.preventDefault(); setBusy(true); setErr(null); try { await api("/images", { body: { prompt: img } }); setOk(t("Image created", "الصورة اتعملت")); setImg(""); load(); refresh(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("Files and data", "الملفات والبيانات")}</h1>
      <ErrorBox error={err} /><Success text={ok} />
      <div className="card flex flex-wrap items-center gap-3">
        <select aria-label="Project" className="input w-auto" value={proj} onChange={(e) => setProj(e.target.value)}><option value="">{t("No project", "من غير مشروع")}</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <input ref={input} type="file" multiple accept=".pdf,.docx,.csv,.xlsx,.txt,.md" className="hidden" id="up" onChange={(e) => upload(e.target.files)} />
        <label htmlFor="up" className="btn-primary cursor-pointer"><Upload className="h-4 w-4" />{busy ? t("Working...", "بيشتغل...") : t("Upload PDF, DOCX, CSV, XLSX", "ارفع PDF أو DOCX أو CSV أو XLSX")}</label>
        <form onSubmit={genImage} className="ml-auto flex gap-2"><input aria-label="Image prompt" className="input w-64" placeholder={t("Describe an image...", "اوصف صورة...")} value={img} onChange={(e) => setImg(e.target.value)} /><button className="btn-ghost" disabled={busy || img.length < 3}><ImageIcon className="h-4 w-4" />{t("Generate", "ولّد")}</button></form>
      </div>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="card space-y-1">
          {!files ? <Spinner /> : files.length === 0 ? <Empty title={t("No files yet", "مفيش ملفات لسه")} hint={t("Upload a document or spreadsheet to analyze it.", "ارفع مستند أو شيت عشان تحلله.")} /> :
            files.map((f) => <div key={f.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 text-sm ${sel?.id === f.id ? "bg-neon/20" : "hover:bg-white/5"}`}>
              <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => open(f)}><FileText className="h-4 w-4 shrink-0 text-neon-soft" /><span className="truncate">{f.filename}</span><span className="badge">{f.kind}</span></button>
              <button onClick={() => del(f)} aria-label={`Delete ${f.filename}`}><Trash2 className="h-4 w-4 text-slate-500 hover:text-red-400" /></button></div>)}
        </div>
        <div className="space-y-4">
          {!sel ? <Empty title={t("Select a file", "اختار ملف")} hint={t("You will see a preview, charts, summary and Q&A here.", "هتشوف معاينة ورسوم وملخص وأسئلة وأجوبة هنا.")} /> : <>
            <div className="card"><div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">{sel.filename} <span className="text-sm font-normal text-slate-400">{fmtBytes(sel.size)}</span></h2>
              <div className="flex gap-2"><a className="btn-ghost" href={`/api/files/${sel.id}/download`}>{t("Download", "نزّل")}</a>{sel.kind !== "image" && <button className="btn-ghost" onClick={summarize} disabled={busy}>{t("Summarize", "لخّص")}</button>}</div></div>
              {sel.kind === "image" ? <img alt={sel.summary || "Generated image"} src={`/api/files/${sel.id}/download`} className="max-h-96 rounded-xl" /> : <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-xs">{sel.preview || t("(no text)", "(مفيش نص)")}</pre>}
              {sel.summary && sel.kind !== "image" && <div className="mt-3 rounded-xl border border-neon/30 bg-neon/10 p-3 text-sm"><p className="label">{t("Summary", "الملخص")}</p><p className="whitespace-pre-wrap">{sel.summary}</p></div>}
            </div>
            {sel.kind !== "image" && <form onSubmit={ask} className="card space-y-3"><label className="label" htmlFor="q">{t("Ask about this file", "اسأل عن الملف ده")}</label>
              <div className="flex gap-2"><input id="q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("What are the key findings?", "إيه أهم النتايج؟")} /><button className="btn-primary" disabled={busy || !q.trim()}>{t("Ask", "اسأل")}</button></div>
              {ans && <div className="space-y-2 text-sm"><p className="whitespace-pre-wrap">{ans.answer}</p><details><summary className="cursor-pointer text-slate-400">{t("Sources used", "المصادر المستخدمة")} ({ans.sources.length})</summary>{ans.sources.map((s: string, i: number) => <pre key={i} className="mt-2 whitespace-pre-wrap rounded bg-black/30 p-2 text-xs">{s}</pre>)}</details></div>}</form>}
            {stats && <div className="card overflow-x-auto"><h3 className="mb-2 font-semibold">{t("Data profile", "ملف البيانات")} ({stats.rows} {t("rows", "صف")})</h3><table className="w-full"><thead><tr><th className="th">{t("Column", "العمود")}</th><th className="th">{t("Type", "النوع")}</th><th className="th">{t("Missing", "ناقص")}</th><th className="th">{t("Unique", "فريد")}</th><th className="th">{t("Summary", "الملخص")}</th></tr></thead><tbody>
              {stats.columns.map((c: any) => <tr key={c.name} className="border-t border-white/5"><td className="td">{c.name}</td><td className="td">{c.dtype}</td><td className="td">{c.missing}</td><td className="td">{c.unique}</td><td className="td text-xs text-slate-400">{c.mean !== undefined ? `mean ${c.mean}, min ${c.min}, max ${c.max}` : (c.top || []).map((t: any) => `${t.value} (${t.count})`).join(", ")}</td></tr>)}</tbody></table></div>}
            {charts && charts.length === 0 && <Empty title={t("No charts could be built from this data", "مقدرناش نعمل رسوم من البيانات دي")} />}
            {charts?.map((c, i) => <div key={i} className="card"><h3 className="mb-2 font-semibold">{c.title}</h3><div className="h-56"><ResponsiveContainer>
              {c.type === "line" ? <LineChart data={c.data}><CartesianGrid stroke="rgba(255,255,255,.06)" /><XAxis dataKey="label" stroke="#64748b" fontSize={11} /><YAxis stroke="#64748b" fontSize={11} /><Tooltip contentStyle={{ background: "#10132a", border: "1px solid #262c55" }} /><Line dataKey="value" stroke="#22d3ee" strokeWidth={2} /></LineChart>
                : <BarChart data={c.data}><CartesianGrid stroke="rgba(255,255,255,.06)" /><XAxis dataKey="label" stroke="#64748b" fontSize={11} /><YAxis stroke="#64748b" fontSize={11} /><Tooltip contentStyle={{ background: "#10132a", border: "1px solid #262c55" }} /><Bar dataKey="value" fill="#7c5cff" radius={[6, 6, 0, 0]} /></BarChart>}
            </ResponsiveContainer></div></div>)}
          </>}
        </div>
      </div>
    </div>
  );
}
