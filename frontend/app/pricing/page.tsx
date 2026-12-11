"use client";
import Link from "next/link";
import { useLang } from "@/lib/lang";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Footer, PublicNav } from "@/components/PublicNav";
import { ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";

const PLAN_AR: Record<string, [string, string]> = {
  free: ["مجاني", "كل اللي تحتاجه تجرّب بيه نيكسورا."],
  pro: ["احترافي", "للمستخدمين اللي بيشتغلوا كتير. دور مميز."],
  business: ["بيزنس", "حدود عالية للفرق."],
};

export default function Pricing() {
  const { t, lang } = useLang();
  const planName = (p: any) => (lang === "ar" ? PLAN_AR[p.code]?.[0] || p.name : p.name);
  const planDesc = (p: any) => (lang === "ar" ? PLAN_AR[p.code]?.[1] || p.description : p.description);
  const [plans, setPlans] = useState<any[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api("/plans").then(setPlans).catch((e) => setErr(e.message)); }, []);
  return (
    <>
      <PublicNav />
      <main id="main" className="mx-auto max-w-5xl px-4 py-16">
        <h1 className="text-center text-4xl font-bold">{t("Simple plans, paid to the owner", "خطط بسيطة، والدفع للمالك")}</h1>
        <p className="mx-auto mt-3 max-w-2xl text-center text-slate-400">{t("Pay by bank transfer or cash, or through the owner's own gateway when enabled. There is no platform commission. Online gateways may charge their own processing fee.", "الدفع تحويل بنكي أو كاش، أو من بوابة المالك لما تكون مفعّلة. مفيش عمولة على المنصة، وبوابات الدفع ممكن تاخد رسوم تحويل.")}</p>
        <div className="mt-10"><ErrorBox error={err} />{!plans && !err && <Spinner />}</div>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {plans?.map((p) => (
            <div key={p.code} className={`card flex flex-col ${p.code === "pro" ? "border-neon/60 glow" : ""}`}>
              <h2 className="text-xl font-bold">{planName(p)}</h2>
              <p className="my-3 text-4xl font-bold">{p.price_cents ? (p.price_cents / 100).toFixed(0) : "0"}<span className="ml-1 text-sm font-normal text-slate-400">{p.currency}{t("/month", "/شهر")}</span></p>
              <p className="mb-4 text-sm text-slate-400">{planDesc(p)}</p>
              <ul className="mb-6 space-y-2 text-sm">
                {[t(`${p.monthly_messages.toLocaleString()} messages / month`, `${p.monthly_messages.toLocaleString()} رسالة / شهر`), t(`${p.monthly_images} images / month`, `${p.monthly_images} صورة / شهر`), t(`${p.storage_mb >= 1024 ? p.storage_mb / 1024 + " GB" : p.storage_mb + " MB"} storage`, `${p.storage_mb >= 1024 ? p.storage_mb / 1024 + " جيجا" : p.storage_mb + " ميجا"} مساحة`), t(`${p.max_upload_mb} MB per upload`, `${p.max_upload_mb} ميجا لكل ملف`)].map((t) => <li key={t} className="flex gap-2"><Check className="h-4 w-4 text-neon-cyan" aria-hidden />{t}</li>)}
              </ul>
              <Link href={p.price_cents ? "/app/billing" : "/register"} className={`mt-auto ${p.code === "pro" ? "btn-primary" : "btn-ghost"}`}>{p.price_cents ? t("Choose ", "اختار ") + planName(p) : t("Start free", "ابدأ مجانًا")}</Link>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
