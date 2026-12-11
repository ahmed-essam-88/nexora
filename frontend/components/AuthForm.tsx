"use client";
import Link from "next/link";
import { useLang } from "@/lib/lang";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBox, Logo, Success } from "./ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { t } = useLang();
  const router = useRouter();
  const { refresh } = useAuth();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reg = mode === "register";

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setOk(null); setBusy(true);
    try {
      const r = await api(`/auth/${mode}`, { body: reg ? f : { email: f.email, password: f.password } });
      if (r.verification_required) { setOk(r.message); return; }
      await refresh(); router.push("/app");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <main id="main" className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="card glow w-full max-w-sm space-y-4" aria-labelledby="t">
        <Link href="/" className="block text-center"><Logo size={36} /></Link>
        <h1 id="t" className="text-center text-xl font-bold">{reg ? t("Create your account", "اعمل حسابك") : t("Welcome back", "أهلاً بيك تاني")}</h1>
        <ErrorBox error={err} /><Success text={ok} />
        {reg && <div><label className="label" htmlFor="n">{t("Name", "الاسم")}</label><input id="n" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></div>}
        <div><label className="label" htmlFor="e">{t("Email", "الإيميل")}</label><input id="e" type="email" required className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></div>
        <div><label className="label" htmlFor="p">{t("Password", "كلمة السر")}</label><input id="p" type="password" required minLength={reg ? 10 : 1} className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete={reg ? "new-password" : "current-password"} />
          {reg && <p className="mt-1 text-xs text-slate-500">{t("At least 10 characters.", "10 حروف على الأقل.")}</p>}</div>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{reg ? t("Create account", "اعمل حساب") : t("Sign in", "دخول")}</button>
        <div className="flex justify-between text-sm text-slate-400">
          {reg ? <Link href="/login" className="hover:text-white">{t("Have an account? Sign in", "عندك حساب؟ ادخل")}</Link> : <><Link href="/register" className="hover:text-white">{t("Create account", "اعمل حساب")}</Link><Link href="/forgot-password" className="hover:text-white">{t("Forgot password?", "نسيت كلمة السر؟")}</Link></>}
        </div>
      </form>
    </main>
  );
}
