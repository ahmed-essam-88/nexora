"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bell, Code2, FileText, PenLine, Search as S, Table2, Sparkles } from "lucide-react";
import { ErrorBox, Meter, Spinner, Empty } from "@/components/ui";
import { api, fmtBytes, fmtDate } from "@/lib/api";

const icons: any = { general: Sparkles, coding: Code2, writing: PenLine, research: S, data: Table2 };

export default function Dashboard() {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api("/dashboard").then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <ErrorBox error={err} />;
  if (!d) return <Spinner />;
  const u = d.usage;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Dashboard</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card space-y-3 md:col-span-2"><h2 className="font-semibold">Usage this month</h2>
          <Meter label="Messages" used={u.messages.used} limit={u.messages.limit} /><Meter label="Images" used={u.images.used} limit={u.images.limit} />
          <Meter label="Storage" used={u.storage.used_bytes} limit={u.storage.limit_bytes} fmt={fmtBytes} /></div>
        <div className="card"><h2 className="font-semibold">Subscription</h2><p className="mt-2 text-3xl font-bold">{u.plan.name}</p>
          <Link href="/app/billing" className="btn-ghost mt-4">Manage plan</Link></div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[["Conversations", d.counts.conversations], ["Files", d.counts.files], ["Projects", d.counts.projects]].map(([l, n]) => <div key={l as string} className="card"><p className="text-sm text-slate-400">{l}</p><p className="text-3xl font-bold">{n}</p></div>)}
      </div>
      <div className="card"><h2 className="mb-3 font-semibold">AI requests, last 14 days</h2>
        {d.daily.length === 0 ? <Empty title="No activity yet" hint="Start a chat to see your usage here." /> :
          <div className="h-52"><ResponsiveContainer><BarChart data={d.daily}><CartesianGrid stroke="rgba(255,255,255,.06)" /><XAxis dataKey="day" stroke="#64748b" fontSize={11} /><YAxis allowDecimals={false} stroke="#64748b" fontSize={11} /><Tooltip contentStyle={{ background: "#10132a", border: "1px solid #262c55" }} /><Bar dataKey="count" fill="#7c5cff" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>}</div>
      <div className="card"><h2 className="mb-3 font-semibold">AI tools</h2>
        <div className="grid gap-3 sm:grid-cols-5">{d.tools.map((t: any) => { const I = icons[t.id] || Sparkles; return <Link key={t.id} href={`/app/chat?mode=${t.id}`} className="btn-ghost flex-col py-4"><I className="h-5 w-5 text-neon-soft" />{t.label}</Link>; })}</div></div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card"><h2 className="mb-3 font-semibold">Recent conversations</h2>{d.recent_conversations.length ? d.recent_conversations.map((c: any) => <Link key={c.id} className="block truncate py-1 text-sm hover:text-neon-soft" href={`/app/chat?c=${c.id}`}>{c.title}</Link>) : <p className="text-sm text-slate-500">None yet</p>}</div>
        <div className="card"><h2 className="mb-3 font-semibold">Recent projects</h2>{d.recent_projects.length ? d.recent_projects.map((c: any) => <Link key={c.id} className="block truncate py-1 text-sm hover:text-neon-soft" href="/app/projects">{c.name}</Link>) : <p className="text-sm text-slate-500">None yet</p>}</div>
        <div className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Bell className="h-4 w-4" />Notifications</h2>{d.notifications.length ? d.notifications.map((n: any) => <p key={n.id} className="py-1 text-sm"><b>{n.title}</b><br /><span className="text-xs text-slate-500">{fmtDate(n.created_at)}</span></p>) : <p className="text-sm text-slate-500">None yet</p>}</div>
      </div>
    </div>
  );
}
