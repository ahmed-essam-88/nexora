"use client";
import Link from "next/link";
import { Logo } from "./ui";
import { useAuth } from "@/lib/auth";
import { useLang } from "@/lib/lang";

export function PublicNav() {
  const { me } = useAuth();
  const { lang, setLang, t } = useLang();
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/70 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3" aria-label="Main">
        <Link href="/" aria-label="NEXORA home"><Logo /></Link>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1 text-sm">
          <button onClick={() => setLang(lang === "ar" ? "en" : "ar")} className="btn-ghost whitespace-nowrap border-0 bg-transparent px-2 text-xs" aria-label={t("Switch to Arabic", "التبديل للإنجليزي")}>{lang === "ar" ? "English" : "العربية"}</button>
          <Link className="btn-ghost whitespace-nowrap border-0 bg-transparent px-2" href="/pricing">{t("Pricing", "الأسعار")}</Link>
          <Link className="btn-ghost hidden whitespace-nowrap border-0 bg-transparent px-2 sm:inline-flex" href="/docs">{t("Docs", "الدليل")}</Link>
          {me ? <Link className="btn-primary whitespace-nowrap" href="/app">{t("Open workspace", "افتح مساحة العمل")}</Link> : <>
            <Link className="btn-ghost whitespace-nowrap" href="/login">{t("Sign in", "دخول")}</Link>
            <Link className="btn-primary whitespace-nowrap" href="/register">{t("Get started", "ابدأ")}</Link></>}
        </div>
      </nav>
    </header>
  );
}
export function Footer() {
  const { t } = useLang();
  return <footer className="mt-24 border-t border-white/5 py-8 text-center text-sm text-slate-500">{t("NEXORA, self-hosted and open source. You own your data, your models and your revenue.", "نيكسورا، مستضافة عندك ومفتوحة المصدر. بياناتك وموديلاتك وإيرادك ليك.")}</footer>;
}
