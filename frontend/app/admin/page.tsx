"use client";
import { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Shell from "@/components/Shell";
import { ErrorBox, Spinner, Success } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useLang } from "@/lib/lang";

const TABS = ["Overview", "Users", "Model usage", "API monitor", "Plans", "Model providers", "Payments", "Reports", "Settings", "Logs"] as const;
const TAB_AR: Record<string, string> = { Overview: "نظرة عامة", Users: "المستخدمون", "Model usage": "استخدام الموديلات", "API monitor": "مراقبة الـ API", Plans: "الخطط", "Model providers": "مزوّدو الموديلات", Payments: "المدفوعات", Reports: "البلاغات", Settings: "الإعدادات", Logs: "السجلات" };
type Tab = (typeof TABS)[number];

function useLoad<T = any>(path: string) {
  const [d, setD] = useState<T | null>(null); const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => api(path).then(setD).catch((e) => setErr(e.message)), [path]);
  useEffect(() => { load(); }, [load]);
  return { d, err, load };
}
const Tip = { contentStyle: { background: "#10132a", border: "1px solid #262c55" } };
const money = (c: number, cur = "") => (c / 100).toFixed(2) + " " + cur;

function Overview() {
  const { t } = useLang();

  const { d, err } = useLoad("/admin/overview");
  if (err) return <ErrorBox error={err} />; if (!d) return <Spinner />;
  const cards = [[t("Users", "المستخدمون"), d.users], [t("Premium", "مدفوع"), d.premium], [t("Conversations", "المحادثات"), d.conversations], [t("Messages", "الرسائل"), d.messages], [t("Files", "الملفات"), d.files], [t("Open reports", "بلاغات مفتوحة"), d.open_reports], [t("Revenue", "الإيراد"), money(d.revenue_cents)]];
  return <div className="space-y-4"><div className="grid grid-cols-2 gap-3 md:grid-cols-4">{cards.map(([l, v]) => <div key={l as string} className="card"><p className="text-xs text-slate-400">{l}</p><p className="text-2xl font-bold">{v}</p></div>)}</div>
    <div className="card"><h3 className="mb-2 font-semibold">{t("Platform activity, 14 days", "نشاط المنصة في 14 يوم")}</h3><div className="h-60"><ResponsiveContainer><BarChart data={d.daily}><CartesianGrid stroke="rgba(255,255,255,.06)" /><XAxis dataKey="day" stroke="#64748b" fontSize={11} /><YAxis stroke="#64748b" fontSize={11} /><Tooltip {...Tip} /><Legend /><Bar dataKey="requests" fill="#7c5cff" /><Bar dataKey="errors" fill="#f87171" /></BarChart></ResponsiveContainer></div></div></div>;
}

function Users() {
  const { t } = useLang();

  const [q, setQ] = useState(""); const { d, err, load } = useLoad(`/admin/users?q=${encodeURIComponent(q)}`); const [m, setM] = useState<string | null>(null); const [plans, setPlans] = useState<any[]>([]);
  useEffect(() => { api("/admin/plans").then(setPlans); }, []);
  async function patch(id: number, body: any) { setM(null); try { await api(`/admin/users/${id}`, { method: "PATCH", body }); load(); } catch (e: any) { setM(e.message); } }
  async function link(id: number) { const r = await api(`/admin/users/${id}/reset-password-link`, { method: "POST" }); prompt(t("One-time reset link (valid 60 min). Send it to the user:", "لينك استعادة صالح 60 دقيقة. ابعته للمستخدم:"), r.url); }
  return <div className="space-y-3"><input aria-label="Search users" className="input max-w-sm" placeholder={t("Search email...", "ابحث بالإيميل...")} value={q} onChange={(e) => setQ(e.target.value)} /><ErrorBox error={err || m} />
    {!d ? <Spinner /> : <div className="card overflow-x-auto"><table className="w-full"><thead><tr>{[t("Email", "الإيميل"), t("Role", "الدور"), t("Plan", "الخطة"), t("Msgs", "رسائل"), t("Active", "مفعّل"), t("Joined", "انضم"), ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody>{d.map((u: any) => <tr key={u.id} className="border-t border-white/5"><td className="td">{u.email}</td>
      <td className="td"><select aria-label="Role" className="input py-1" value={u.role} onChange={(e) => patch(u.id, { role: e.target.value })}>{["user", "premium", "admin"].map((r) => <option key={r}>{r}</option>)}</select></td>
      <td className="td"><select aria-label="Plan" className="input py-1" value={u.plan || ""} onChange={(e) => patch(u.id, { plan_code: e.target.value })}>{plans.map((p) => <option key={p.code}>{p.code}</option>)}</select></td>
      <td className="td">{u.messages}</td><td className="td"><input type="checkbox" aria-label="Active" checked={u.is_active} onChange={(e) => patch(u.id, { is_active: e.target.checked })} /></td><td className="td text-xs">{fmtDate(u.created_at)}</td><td className="td"><button className="btn-ghost" onClick={() => link(u.id)}>{t("Reset link", "لينك استعادة")}</button></td></tr>)}</tbody></table></div>}</div>;
}

function Usage() {
  const { t } = useLang();

  const { d, err } = useLoad("/admin/usage"); if (err) return <ErrorBox error={err} />; if (!d) return <Spinner />;
  return <div className="space-y-4"><div className="card overflow-x-auto"><h3 className="mb-2 font-semibold">{t("By model", "حسب الموديل")}</h3><table className="w-full"><thead><tr>{[t("Model", "الموديل"), t("Kind", "النوع"), t("Requests", "الطلبات"), t("Tokens in", "توكنز داخل"), t("Tokens out", "توكنز خارج"), t("Avg ms", "متوسط مللي")].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody>{d.by_model.map((r: any, i: number) => <tr key={i} className="border-t border-white/5">{[r.model, r.kind, r.requests, r.tokens_in, r.tokens_out, r.avg_ms].map((x, j) => <td key={j} className="td">{x}</td>)}</tr>)}</tbody></table>{!d.by_model.length && <p className="text-sm text-slate-500">{t("No model usage yet.", "مفيش استخدام موديلات لسه.")}</p>}</div>
    <div className="grid gap-4 md:grid-cols-2"><div className="card"><h3 className="mb-2 font-semibold">{t("Top users", "أكثر المستخدمين")}</h3>{d.top_users.map((u: any) => <p key={u.email} className="flex justify-between text-sm"><span>{u.email}</span><span>{u.requests}</span></p>)}</div>
      <div className="card"><h3 className="mb-2 font-semibold">{t("Recent errors", "أحدث الأخطاء")}</h3>{d.recent_errors.length ? d.recent_errors.map((e: any, i: number) => <p key={i} className="py-1 text-xs text-red-300">{fmtDate(e.at)} · {e.kind}: {e.error}</p>) : <p className="text-sm text-slate-500">{t("None", "مفيش")}</p>}</div></div></div>;
}

function ApiMonitor() {
  const { t } = useLang();

  const { d, err } = useLoad("/admin/api-usage"); if (err) return <ErrorBox error={err} />; if (!d) return <Spinner />;
  return <div className="space-y-4"><div className="grid grid-cols-2 gap-3"><div className="card"><p className="text-xs text-slate-400">{t("Requests (24h)", "طلبات (24 ساعة)")}</p><p className="text-2xl font-bold">{d.last_24h.requests}</p></div><div className="card"><p className="text-xs text-slate-400">{t("Server errors (24h)", "أخطاء السيرفر (24 ساعة)")}</p><p className="text-2xl font-bold">{d.last_24h.server_errors}</p></div></div>
    <div className="card overflow-x-auto"><h3 className="mb-2 font-semibold">{t("Top endpoints", "أكثر المسارات")}</h3><table className="w-full"><tbody>{d.top_paths.map((p: any) => <tr key={p.path} className="border-t border-white/5"><td className="td">{p.path}</td><td className="td">{p.requests}</td><td className="td">{p.avg_ms} ms</td></tr>)}</tbody></table></div>
    <div className="card"><h3 className="mb-2 font-semibold">{t("Recent 5xx errors", "أخطاء 5xx الأخيرة")}</h3>{d.recent_errors.length ? d.recent_errors.map((e: any, i: number) => <p key={i} className="text-xs text-red-300">{fmtDate(e.at)} {e.method} {e.path} → {e.status}</p>) : <p className="text-sm text-slate-500">{t("None", "مفيش")}</p>}</div></div>;
}

function Plans() {
  const { t } = useLang();

  const { d, err, load } = useLoad("/admin/plans"); const blank = { code: "", name: "", price_cents: 0, currency: "USD", monthly_messages: 100, monthly_images: 5, storage_mb: 100, max_upload_mb: 10, description: "", active: true };
  const [f, setF] = useState<any>(blank); const [m, setM] = useState<string | null>(null);
  async function save(e: React.FormEvent) { e.preventDefault(); setM(null); try { await api("/admin/plans", { method: "PUT", body: { ...f, price_cents: +f.price_cents, monthly_messages: +f.monthly_messages, monthly_images: +f.monthly_images, storage_mb: +f.storage_mb, max_upload_mb: +f.max_upload_mb } }); setF(blank); load(); } catch (e: any) { setM(e.message); } }
  if (err) return <ErrorBox error={err} />; if (!d) return <Spinner />;
  const num = ["price_cents", "monthly_messages", "monthly_images", "storage_mb", "max_upload_mb"];
  return <div className="space-y-4"><div className="card overflow-x-auto"><table className="w-full"><thead><tr>{[t("Code", "الكود"), t("Name", "الاسم"), t("Price", "السعر"), t("Msgs", "رسائل"), t("Images", "صور"), t("Storage MB", "مساحة"), t("Upload MB", "رفع"), t("Active", "مفعّل"), ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody>{d.map((p: any) => <tr key={p.id} className="border-t border-white/5"><td className="td">{p.code}</td><td className="td">{p.name}</td><td className="td">{money(p.price_cents, p.currency)}</td><td className="td">{p.monthly_messages}</td><td className="td">{p.monthly_images}</td><td className="td">{p.storage_mb}</td><td className="td">{p.max_upload_mb}</td><td className="td">{p.active ? "yes" : "no"}</td><td className="td"><button className="btn-ghost" onClick={() => setF(p)}>{t("Edit", "تعديل")}</button></td></tr>)}</tbody></table></div>
    <form onSubmit={save} className="card grid gap-3 md:grid-cols-4"><ErrorBox error={m} />{["code", "name", "currency", ...num, "description"].map((k) => <div key={k} className={k === "description" ? "md:col-span-2" : ""}><label className="label" htmlFor={"p" + k}>{k.replace(/_/g, " ")}</label><input id={"p" + k} className="input" type={num.includes(k) ? "number" : "text"} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>)}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />{t("Active", "مفعّل")}</label><button className="btn-primary md:col-span-4">{t("Save plan (price in cents)", "احفظ الخطة (السعر بالقروش)")}</button></form></div>;
}

function Providers() {
  const { t } = useLang();

  const { d, err, load } = useLoad("/admin/providers"); const blank = { name: "", kind: "ollama", base_url: "http://localhost:11434", default_model: "qwen2.5:1.5b", api_key_env: "", enabled: true, is_default: false, max_tokens: 1024, temperature: 0.7 };
  const [f, setF] = useState<any>(blank); const [m, setM] = useState<string | null>(null);
  async function save(e: React.FormEvent) { e.preventDefault(); setM(null); try { await api("/admin/providers", { method: "PUT", body: { ...f, max_tokens: +f.max_tokens, temperature: +f.temperature } }); setF(blank); load(); } catch (e: any) { setM(e.message); } }
  async function del(id: number) { if (confirm(t("Delete provider?", "تحذف المزوّد؟"))) { await api(`/admin/providers/${id}`, { method: "DELETE" }); load(); } }
  if (err) return <ErrorBox error={err} />; if (!d) return <Spinner />;
  return <div className="space-y-4">{d.map((p: any) => <div key={p.id} className="card"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{p.name}</h3><span className="badge">{p.kind}</span>{p.is_default && <span className="badge">default</span>}<span className={`badge ${p.status.available ? "text-emerald-300" : "text-red-300"}`}>{p.status.available ? t("online", "متاح") : t("offline", "مش متاح")}</span><button className="btn-ghost ml-auto" onClick={() => setF({ ...p })}>{t("Edit", "تعديل")}</button><button className="btn-danger" onClick={() => del(p.id)}>{t("Delete", "امسح")}</button></div>
    <p className="mt-2 text-sm text-slate-400">{p.base_url} · model {p.default_model || "-"} · {p.status.message}</p>
    <p className="mt-1 text-xs text-slate-500">Installed: {p.status.models.map((x: any) => x.name).join(", ") || "none"}</p></div>)}
    <form onSubmit={save} className="card grid gap-3 md:grid-cols-3"><ErrorBox error={m} />
      {[["name", "Name"], ["base_url", "Base URL"], ["default_model", "Default model"], ["api_key_env", "API key env var NAME (optional, key itself is never stored)"], ["max_tokens", "Max tokens"], ["temperature", "Temperature"]].map(([k, l]) => <div key={k}><label className="label" htmlFor={"v" + k}>{l}</label><input id={"v" + k} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>)}
      <div><label className="label" htmlFor="vk">Kind</label><select id="vk" className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="ollama">Ollama</option><option value="openai_compatible">OpenAI-compatible (local)</option></select></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.enabled} onChange={(e) => setF({ ...f, enabled: e.target.checked })} />{t("Enabled", "مفعّل")}</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_default} onChange={(e) => setF({ ...f, is_default: e.target.checked })} />{t("Default", "افتراضي")}</label>
      <button className="btn-primary md:col-span-3">{t("Save provider", "احفظ المزوّد")}</button></form></div>;
}

function Payments() {
  const { t } = useLang();

  const { d, err, load } = useLoad("/admin/payments"); const rev = useLoad("/admin/revenue"); const [m, setM] = useState<string | null>(null);
  async function act(path: string, body: any) { setM(null); try { await api(path, { body }); load(); rev.load(); } catch (e: any) { setM(e.message); } }
  if (err) return <ErrorBox error={err} />; if (!d || !rev.d) return <Spinner />; const r = rev.d;
  return <div className="space-y-4"><ErrorBox error={m} />
    <div className="grid gap-3 md:grid-cols-4">{[["Owner", r.owner], ["Gross", money(r.gross_cents, r.currency)], ["Refunded", money(r.refunded_cents, r.currency)], ["Net", money(r.net_cents, r.currency)]].map(([l, v]) => <div key={l} className="card"><p className="text-xs text-slate-400">{l}</p><p className="text-lg font-bold">{v}</p></div>)}</div>
    <p className="text-xs text-slate-500">{r.note} <a className="underline" href="/api/admin/revenue.csv">Download CSV</a></p>
    <div className="card overflow-x-auto"><table className="w-full"><thead><tr>{["#", t("Customer", "العميل"), t("Plan", "الخطة"), t("Method", "الطريقة"), t("Amount", "المبلغ"), t("Reference", "التحويل"), t("Status", "الحالة"), ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody>{d.map((p: any) => <tr key={p.id} className="border-t border-white/5"><td className="td">{p.id}</td><td className="td">{p.user}</td><td className="td">{p.plan}</td><td className="td">{p.method}</td><td className="td">{p.amount}</td><td className="td">{p.reference || "-"}</td><td className="td"><span className="badge">{p.status}</span></td>
      <td className="td space-x-1">{["pending", "submitted"].includes(p.status) && p.method !== "gateway" && <><button className="btn-primary" onClick={() => act(`/admin/payments/${p.id}/verify`, { approve: true })}>{t("Confirm", "تأكيد")}</button><button className="btn-danger" onClick={() => act(`/admin/payments/${p.id}/verify`, { approve: false })}>{t("Reject", "رفض")}</button></>}{p.status === "verified" && <button className="btn-danger" onClick={() => { const reason = prompt("Refund reason?"); if (reason !== null) act(`/admin/payments/${p.id}/refund`, { reason }); }}>{t("Refund", "استرداد")}</button>}</td></tr>)}</tbody></table>{!d.length && <p className="text-sm text-slate-500">{t("No payments yet.", "مفيش مدفوعات لسه.")}</p>}</div></div>;
}

function Reports() {
  const { t } = useLang();

  const { d, err, load } = useLoad("/admin/reports");
  async function set(id: number, status: string) { const resolution = status === "resolved" || status === "dismissed" ? prompt("Note for the user (optional)") || "" : ""; await api(`/admin/reports/${id}`, { method: "PATCH", body: { status, resolution } }); load(); }
  if (err) return <ErrorBox error={err} />; if (!d) return <Spinner />;
  return <div className="space-y-3">{!d.length && <p className="text-sm text-slate-500">{t("No reports.", "مفيش بلاغات.")}</p>}{d.map((r: any) => <div key={r.id} className="card"><div className="flex items-center gap-2"><span className="badge">{r.kind}</span><span className="badge">{r.status}</span><span className="text-xs text-slate-500">{fmtDate(r.created_at)}</span></div><p className="mt-2 whitespace-pre-wrap text-sm">{r.body}</p>{r.resolution && <p className="mt-1 text-xs text-slate-400">Resolution: {r.resolution}</p>}
    <div className="mt-2 flex gap-2">{["reviewing", "resolved", "dismissed"].map((s) => <button key={s} className="btn-ghost" onClick={() => set(r.id, s)}>{s}</button>)}</div></div>)}</div>;
}

function SettingsTab() {
  const { t } = useLang();

  const { d, err, load } = useLoad("/admin/settings"); const [f, setF] = useState<any>(null); const [ok, setOk] = useState<string | null>(null); const [m, setM] = useState<string | null>(null);
  useEffect(() => { if (d) setF(d); }, [d]);
  async function save(e: React.FormEvent) { e.preventDefault(); setM(null); setOk(null); try { await api("/admin/settings", { method: "PUT", body: f }); setOk(t("Saved", "اتحفظ")); load(); } catch (e: any) { setM(e.message); } }
  if (err) return <ErrorBox error={err} />; if (!f) return <Spinner />;
  const bools = ["registration_open", "email_verification_required", "maintenance_mode", "cash_enabled", "bank_transfer_enabled", "gateway_enabled"];
  return <form onSubmit={save} className="card grid gap-3 md:grid-cols-2"><ErrorBox error={m} /><Success text={ok} />
    {Object.keys(f).filter((k) => !bools.includes(k)).map((k) => <div key={k} className={k === "bank_instructions" ? "md:col-span-2" : ""}><label className="label" htmlFor={"s" + k}>{k.replace(/_/g, " ")}</label>{k === "bank_instructions" ? <textarea id={"s" + k} className="input" rows={3} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /> : <input id={"s" + k} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</div>)}
    <div className="grid gap-2 md:col-span-2 md:grid-cols-3">{bools.map((k) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f[k] === "true"} onChange={(e) => setF({ ...f, [k]: String(e.target.checked) })} />{k.replace(/_/g, " ")}</label>)}</div>
    <p className="text-xs text-slate-500 md:col-span-2">Owner business name and bank instructions appear on invoices and checkout. Revenue always goes to the account you describe here.</p>
    <button className="btn-primary md:col-span-2">{t("Save settings", "احفظ الإعدادات")}</button></form>;
}

function Logs() {
  const { t } = useLang();

  const o = useLoad("/admin/outbox"), a = useLoad("/admin/audit");
  return <div className="grid gap-4 md:grid-cols-2"><div className="card"><h3 className="mb-1 font-semibold">{t("Email outbox", "صندوق الإيميلات")}</h3><p className="mb-2 text-xs text-slate-500">Emails that need delivery (shown here when SMTP is not configured).</p>{o.d ? (o.d.length ? o.d.map((e: any) => <details key={e.id} className="border-t border-white/5 py-2 text-sm"><summary className="cursor-pointer">{e.to} · {e.subject} <span className="badge">{e.status}</span></summary><pre className="mt-1 whitespace-pre-wrap text-xs">{e.body}</pre></details>) : <p className="text-sm text-slate-500">Empty</p>) : <Spinner />}</div>
    <div className="card"><h3 className="mb-2 font-semibold">{t("Audit log", "سجل العمليات")}</h3>{a.d ? a.d.map((x: any) => <p key={x.id} className="border-t border-white/5 py-1 text-xs"><span className="text-slate-500">{fmtDate(x.created_at)}</span> #{x.actor_id} <b>{x.action}</b> {x.detail}</p>) : <Spinner />}</div></div>;
}

export default function Admin() {
  const { lang, t } = useLang();

  const [tab, setTab] = useState<Tab>("Overview");
  const C: Record<Tab, React.ReactNode> = { Overview: <Overview />, Users: <Users />, "Model usage": <Usage />, "API monitor": <ApiMonitor />, Plans: <Plans />, "Model providers": <Providers />, Payments: <Payments />, Reports: <Reports />, Settings: <SettingsTab />, Logs: <Logs /> };
  return <Shell admin><h1 className="mb-4 text-3xl font-bold">{t("Admin console", "لوحة الإدارة")}</h1>
    <div role="tablist" className="mb-6 flex flex-wrap gap-2">{TABS.map((name) => <button key={name} role="tab" aria-selected={tab === name} onClick={() => setTab(name)} className={tab === name ? "btn-primary" : "btn-ghost"}>{lang === "ar" ? TAB_AR[name] : name}</button>)}</div>{C[tab]}</Shell>;
}
