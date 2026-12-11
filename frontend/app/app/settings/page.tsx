"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/lang";
import { ErrorBox, Success } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function SettingsPage() {
  const { t } = useLang();
  const { me, refresh } = useAuth();
  const [p, setP] = useState({ name: "", bio: "", theme_notify: true }); const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const [sessions, setSessions] = useState<any[]>([]); const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  useEffect(() => { if (me) setP({ name: me.name, bio: me.bio, theme_notify: me.preferences?.notify !== false }); }, [me]);
  const loadS = () => api("/auth/sessions").then(setSessions).catch(() => {});
  useEffect(() => { loadS(); }, []);
  async function save(e: React.FormEvent) { e.preventDefault(); setErr(null); try { await api("/auth/me", { method: "PATCH", body: { name: p.name, bio: p.bio, preferences: { notify: p.theme_notify } } }); setOk(t("Profile saved", "البيانات اتحفظت")); refresh(); } catch (e: any) { setErr(e.message); } }
  async function change(e: React.FormEvent) { e.preventDefault(); setErr(null); try { await api("/auth/change-password", { body: pw }); setOk(t("Password changed. Other devices were signed out.", "كلمة السر اتغيرت. الأجهزة التانية اتخرجت.")); setPw({ current_password: "", new_password: "" }); loadS(); } catch (e: any) { setErr(e.message); } }
  async function revoke(id: number) { await api(`/auth/sessions/${id}`, { method: "DELETE" }); loadS(); }
  async function resend() { await api("/auth/resend-verification", { method: "POST" }); setOk(t("Verification email sent (or queued if the server has no SMTP).", "إيميل التأكيد اتبعت (أو اتحفظ لو السيرفر مش فيه SMTP).")); }
  return (
    <div className="max-w-2xl space-y-6"><h1 className="text-3xl font-bold">{t("Settings", "الإعدادات")}</h1><ErrorBox error={err} /><Success text={ok} />
      <form onSubmit={save} className="card space-y-3"><h2 className="font-semibold">{t("Profile", "الملف الشخصي")}</h2>
        <div><label className="label" htmlFor="n">{t("Name", "الاسم")}</label><input id="n" className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></div>
        <div><label className="label" htmlFor="b">{t("Bio", "نبذة")}</label><textarea id="b" className="input" rows={3} value={p.bio} onChange={(e) => setP({ ...p, bio: e.target.value })} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.theme_notify} onChange={(e) => setP({ ...p, theme_notify: e.target.checked })} />{t("Show in-app notifications", "اعرض الإشعارات داخل التطبيق")}</label>
        <p className="text-sm text-slate-400">{me?.email} {me?.email_verified ? "· verified" : <button type="button" onClick={resend} className="underline">{t("Not verified. Resend email", "مش متأكد. ابعت الإيميل تاني")}</button>}</p>
        <button className="btn-primary">{t("Save profile", "احفظ البيانات")}</button></form>
      <form onSubmit={change} className="card space-y-3"><h2 className="font-semibold">{t("Change password", "تغيير كلمة السر")}</h2>
        <input aria-label="Current password" type="password" required className="input" placeholder={t("Current password", "كلمة السر الحالية")} autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
        <input aria-label="New password" type="password" required minLength={10} className="input" placeholder={t("New password (10+ characters)", "كلمة سر جديدة (10 حروف أو أكتر)")} autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /><button className="btn-primary">{t("Update password", "حدّث كلمة السر")}</button></form>
      <div className="card space-y-2"><h2 className="font-semibold">{t("Active sessions", "الجلسات المفتوحة")}</h2>{sessions.map((s) => <div key={s.id} className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0 truncate">{s.user_agent || t("Unknown device", "جهاز غير معروف")} · {fmtDate(s.created_at)} {s.current && <span className="badge ml-1">{t("this device", "الجهاز ده")}</span>}</span>{!s.current && <button className="btn-danger" onClick={() => revoke(s.id)}>{t("Sign out", "خروج")}</button>}</div>)}</div>
    </div>
  );
}
