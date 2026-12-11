"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/lang";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";

export default function Notifications() {
  const { t } = useLang();
  const [d, setD] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [rep, setRep] = useState({ kind: "complaint", body: "" }); const [sent, setSent] = useState(false);
  const load = () => api("/notifications").then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  async function readAll() { await api("/notifications/read", { method: "POST" }); load(); }
  async function report(e: React.FormEvent) { e.preventDefault(); try { await api("/reports", { body: rep }); setSent(true); setRep({ ...rep, body: "" }); } catch (e: any) { setErr(e.message); } }
  return (
    <div className="space-y-6"><div className="flex items-center justify-between"><h1 className="text-3xl font-bold">{t("Notifications", "الإشعارات")}</h1><button className="btn-ghost" onClick={readAll}>{t("Mark all read", "علّم الكل كمقروء")}</button></div><ErrorBox error={err} />
      {!d ? <Spinner /> : d.items.length === 0 ? <Empty title={t("You're all caught up", "كل حاجة مقروءة")} /> : d.items.map((n: any) => <div key={n.id} className={`card ${n.read ? "opacity-60" : "border-neon/40"}`}><p className="font-semibold">{n.title}</p><p className="text-sm text-slate-400">{n.body}</p><p className="mt-1 text-xs text-slate-500">{fmtDate(n.created_at)}</p></div>)}
      <form onSubmit={report} className="card space-y-3"><h2 className="font-semibold">{t("Report a problem or send a complaint", "بلّغ عن مشكلة أو ابعت شكوى")}</h2>
        {sent && <p role="status" className="text-sm text-emerald-300">{t("Thanks, the administrators will review it.", "شكرًا، الإدارة هتراجعها.")}</p>}
        <select aria-label="Kind" className="input w-auto" value={rep.kind} onChange={(e) => setRep({ ...rep, kind: e.target.value })}><option value="complaint">{t("Complaint", "شكوى")}</option><option value="bug">{t("Bug", "خطأ")}</option><option value="abuse">{t("Abuse", "إساءة")}</option></select>
        <textarea aria-label="Details" required minLength={3} className="input" rows={3} value={rep.body} onChange={(e) => setRep({ ...rep, body: e.target.value })} /><button className="btn-primary">{t("Send report", "ابعت البلاغ")}</button></form>
    </div>
  );
}
