"use client";
import { useEffect, useState } from "react";
import { ErrorBox, Success } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function SettingsPage() {
  const { me, refresh } = useAuth();
  const [p, setP] = useState({ name: "", bio: "", theme_notify: true }); const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const [sessions, setSessions] = useState<any[]>([]); const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  useEffect(() => { if (me) setP({ name: me.name, bio: me.bio, theme_notify: me.preferences?.notify !== false }); }, [me]);
  const loadS = () => api("/auth/sessions").then(setSessions).catch(() => {});
  useEffect(() => { loadS(); }, []);
  async function save(e: React.FormEvent) { e.preventDefault(); setErr(null); try { await api("/auth/me", { method: "PATCH", body: { name: p.name, bio: p.bio, preferences: { notify: p.theme_notify } } }); setOk("Profile saved"); refresh(); } catch (e: any) { setErr(e.message); } }
  async function change(e: React.FormEvent) { e.preventDefault(); setErr(null); try { await api("/auth/change-password", { body: pw }); setOk("Password changed. Other devices were signed out."); setPw({ current_password: "", new_password: "" }); loadS(); } catch (e: any) { setErr(e.message); } }
  async function revoke(id: number) { await api(`/auth/sessions/${id}`, { method: "DELETE" }); loadS(); }
  async function resend() { await api("/auth/resend-verification", { method: "POST" }); setOk("Verification email sent (or queued if the server has no SMTP)."); }
  return (
    <div className="max-w-2xl space-y-6"><h1 className="text-3xl font-bold">Settings</h1><ErrorBox error={err} /><Success text={ok} />
      <form onSubmit={save} className="card space-y-3"><h2 className="font-semibold">Profile</h2>
        <div><label className="label" htmlFor="n">Name</label><input id="n" className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></div>
        <div><label className="label" htmlFor="b">Bio</label><textarea id="b" className="input" rows={3} value={p.bio} onChange={(e) => setP({ ...p, bio: e.target.value })} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.theme_notify} onChange={(e) => setP({ ...p, theme_notify: e.target.checked })} />Show in-app notifications</label>
        <p className="text-sm text-slate-400">{me?.email} {me?.email_verified ? "· verified" : <button type="button" onClick={resend} className="underline">Not verified. Resend email</button>}</p>
        <button className="btn-primary">Save profile</button></form>
      <form onSubmit={change} className="card space-y-3"><h2 className="font-semibold">Change password</h2>
        <input aria-label="Current password" type="password" required className="input" placeholder="Current password" autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
        <input aria-label="New password" type="password" required minLength={10} className="input" placeholder="New password (10+ characters)" autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /><button className="btn-primary">Update password</button></form>
      <div className="card space-y-2"><h2 className="font-semibold">Active sessions</h2>{sessions.map((s) => <div key={s.id} className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0 truncate">{s.user_agent || "Unknown device"} · {fmtDate(s.created_at)} {s.current && <span className="badge ml-1">this device</span>}</span>{!s.current && <button className="btn-danger" onClick={() => revoke(s.id)}>Sign out</button>}</div>)}</div>
    </div>
  );
}
