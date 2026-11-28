"use client";
import { useEffect, useState } from "react";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";

export default function Notifications() {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [rep, setRep] = useState({ kind: "complaint", body: "" }); const [sent, setSent] = useState(false);
  const load = () => api("/notifications").then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  async function readAll() { await api("/notifications/read", { method: "POST" }); load(); }
  async function report(e: React.FormEvent) { e.preventDefault(); try { await api("/reports", { body: rep }); setSent(true); setRep({ ...rep, body: "" }); } catch (e: any) { setErr(e.message); } }
  return (
    <div className="space-y-6"><div className="flex items-center justify-between"><h1 className="text-3xl font-bold">Notifications</h1><button className="btn-ghost" onClick={readAll}>Mark all read</button></div><ErrorBox error={err} />
      {!d ? <Spinner /> : d.items.length === 0 ? <Empty title="You're all caught up" /> : d.items.map((n: any) => <div key={n.id} className={`card ${n.read ? "opacity-60" : "border-neon/40"}`}><p className="font-semibold">{n.title}</p><p className="text-sm text-slate-400">{n.body}</p><p className="mt-1 text-xs text-slate-500">{fmtDate(n.created_at)}</p></div>)}
      <form onSubmit={report} className="card space-y-3"><h2 className="font-semibold">Report a problem or send a complaint</h2>
        {sent && <p role="status" className="text-sm text-emerald-300">Thanks, the administrators will review it.</p>}
        <select aria-label="Kind" className="input w-auto" value={rep.kind} onChange={(e) => setRep({ ...rep, kind: e.target.value })}><option value="complaint">Complaint</option><option value="bug">Bug</option><option value="abuse">Abuse</option></select>
        <textarea aria-label="Details" required minLength={3} className="input" rows={3} value={rep.body} onChange={(e) => setRep({ ...rep, body: e.target.value })} /><button className="btn-primary">Send report</button></form>
    </div>
  );
}
