"use client";
import Link from "next/link";
import { useLang } from "@/lib/lang";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ErrorBox, Logo, Success } from "@/components/ui";
import { api } from "@/lib/api";

function Form() {
  const { t } = useLang();
  const token = useSearchParams().get("token") || "";
  const [pw, setPw] = useState(""); const [ok, setOk] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) { e.preventDefault(); setErr(null); try { await api("/auth/reset-password", { body: { token, password: pw } }); setOk(true); } catch (e: any) { setErr(e.message); } }
  return (
    <form onSubmit={go} className="card w-full max-w-sm space-y-4">
      <Link href="/" className="block text-center"><Logo size={36} /></Link>
      <h1 className="text-center text-xl font-bold">{t("Choose a new password", "اختار كلمة سر جديدة")}</h1>
      <ErrorBox error={err} />{ok && <Success text={t("Password updated. You can sign in now.", "كلمة السر اتحدثت. تقدر تدخل دلوقتي.")} />}
      <div><label className="label" htmlFor="p">{t("New password", "كلمة السر الجديدة")}</label><input id="p" type="password" minLength={10} required className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
      <button className="btn-primary w-full" disabled={!token || ok}>{t("Update password", "حدّث كلمة السر")}</button>
      <Link href="/login" className="block text-center text-sm text-slate-400 hover:text-white">{t("Go to sign in", "روح للدخول")}</Link>
    </form>
  );
}
export default function Page() { return <main id="main" className="flex min-h-screen items-center justify-center px-4"><Suspense><Form /></Suspense></main>; }
