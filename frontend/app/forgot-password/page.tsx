"use client";
import Link from "next/link";
import { useLang } from "@/lib/lang";
import { useState } from "react";
import { ErrorBox, Logo, Success } from "@/components/ui";
import { api } from "@/lib/api";

export default function Forgot() {
  const { t } = useLang();
  const [email, setEmail] = useState(""); const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) { e.preventDefault(); setErr(null); try { const r = await api("/auth/forgot-password", { body: { email } }); setMsg(r.message); } catch (e: any) { setErr(e.message); } }
  return (
    <main id="main" className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={go} className="card w-full max-w-sm space-y-4">
        <Link href="/" className="block text-center"><Logo size={36} /></Link>
        <h1 className="text-center text-xl font-bold">{t("Reset password", "استعادة كلمة السر")}</h1>
        <ErrorBox error={err} /><Success text={msg} />
        <div><label className="label" htmlFor="e">{t("Email", "الإيميل")}</label><input id="e" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <button className="btn-primary w-full">{t("Send reset link", "ابعت لينك الاستعادة")}</button>
        <Link href="/login" className="block text-center text-sm text-slate-400 hover:text-white">{t("Back to sign in", "رجوع للدخول")}</Link>
      </form>
    </main>
  );
}
