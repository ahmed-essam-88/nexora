"use client";
import Link from "next/link";
import { BarChart3, Bot, Code2, FileText, FolderKanban, Image as Img, Lock, Search, Share2, Sparkles, Server, CreditCard } from "lucide-react";
import { Footer, PublicNav } from "@/components/PublicNav";
import { useLang } from "@/lib/lang";

const features = [
  [Bot, "Assistant chat with memory", "مساعد بمذاكرة", "Five assistant modes: general, coding, writing, research and data analyst. Full history, search and favorites.", "خمسة أوضاع للمساعد: عام، برمجة، كتابة، بحث، ومحلل بيانات. سجل كامل وبحث ومفضلة."],
  [FileText, "Documents that answer back", "مستندات بتجاوبك", "Upload PDF, DOCX, CSV or XLSX. Summarize, ask questions, and see which passages the answer came from.", "ارفع PDF أو DOCX أو CSV أو XLSX. لخّص، اسأل، وشوف الفقرات اللي الإجابة جاية منها."],
  [BarChart3, "Real charts from your data", "رسوم حقيقية من بياناتك", "Charts are computed from your files, not guessed by a model. Export them with the analysis.", "الرسوم بتتحسب من ملفاتك، مش تخمين من موديل. وتقدر تصدّرها مع التحليل."],
  [Code2, "Code review and debugging", "مراجعة كود وتصحيح أخطاء", "Explain, review and fix code in the same workspace.", "اشرح وراجع وصلّح الكود في نفس مساحة العمل."],
  [FolderKanban, "Project workspaces", "مساحات مشاريع", "Keep conversations and files together per project.", "خلي المحادثات والملفات مع بعض لكل مشروع."],
  [Share2, "Sharing with permissions", "مشاركة بصلاحيات", "View-only or comment links with expiry. Revoke any time.", "لينكات مشاهدة أو تعليق بتاريخ انتهاء. وتلغيها في أي وقت."],
  [Img, "Image generation", "توليد صور", "Through your own local Stable Diffusion server. Clearly off when not configured.", "من سيرفر Stable Diffusion اللي عندك. وبيبان مقفول لو مش متظبط."],
  [Search, "Search everything", "بحث في كل حاجة", "Find any message in any past conversation.", "لاقي أي رسالة في أي محادثة قديمة."],
  [CreditCard, "Owner-controlled billing", "فوترة بإيد المالك", "Cash, bank transfer or your own gateway. Every payment goes to you. No commission.", "كاش أو تحويل بنكي أو بوابة الدفع بتاعتك. كل مبلغ بيروح ليك، ومن غير عمولة."],
  [Lock, "Secure by default", "آمن من الأساس", "Argon2id passwords, HTTP-only sessions, CSRF protection, role-based access.", "باسوردات Argon2id، وجلسات HTTP-only، وحماية CSRF، وصلاحيات حسب الدور."],
  [Server, "Open models", "موديلات مفتوحة", "Self-host it with Ollama and open models: CPU works, no API keys, no bills. The hosted demo uses a free shared service.", "استضفها بنفسك مع Ollama وموديلات مفتوحة: تشتغل على المعالج، من غير مفاتيح ولا فواتير. النسخة المستضافة بتستخدم خدمة مجانية مشتركة."],
  [Sparkles, "Admin console", "لوحة إدارة", "Users, plans, usage, model providers, reports, revenue and API errors in one place.", "المستخدمين والخطط والاستخدام ومزوّدي الموديلات والتقارير والإيراد وأخطاء الـ API في مكان واحد."],
] as const;

export default function Home() {
  const { t } = useLang();
  return (
    <>
      <PublicNav />
      <main id="main">
        <section className="mx-auto max-w-6xl px-4 pb-10 pt-20 text-center">
          <span className="badge animate-fadeUp">{t("Open source · self-hosted · zero subscriptions", "مفتوح المصدر · مستضاف عندك · من غير اشتراكات")}</span>
          <h1 className="mx-auto mt-6 max-w-3xl animate-fadeUp text-5xl font-bold leading-tight md:text-6xl">
            {t("One workspace for", "مساحة عمل واحدة لـ")} <span className="bg-gradient-to-r from-neon-soft to-neon-cyan bg-clip-text text-transparent">{t("documents, data and chat", "المستندات والبيانات والمحادثة")}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-400">{t("NEXORA brings chat, document analysis, charts, projects and billing together. It works with open-source models; the hosted demo sends what you type to a free shared service.", "نيكسورا بتجمع المحادثة وتحليل المستندات والرسوم والمشاريع والفوترة في مكان واحد. بتشتغل بموديلات مفتوحة المصدر، والنسخة المستضافة بتبعت اللي بتكتبه لخدمة مجانية مشتركة.")}</p>
          <div className="mt-8 flex justify-center gap-3">
            <Link href="/register" className="btn-primary px-6 py-3 text-base">{t("Create free account", "اعمل حساب مجاني")}</Link>
            <Link href="/docs" className="btn-ghost px-6 py-3 text-base">{t("Read the docs", "اقرا الدليل")}</Link>
          </div>
          <div className="glow mx-auto mt-14 max-w-4xl animate-float rounded-2xl border border-white/10 bg-ink-800/70 p-4 text-left">
            <p className="mb-2 text-xs text-slate-500">{t("Example conversation (illustrative, not real output)", "محادثة كمثال (توضيحي، مش ناتج حقيقي)")}</p>
            <div className="mb-3 flex gap-1.5"><i className="h-3 w-3 rounded-full bg-red-400/70" /><i className="h-3 w-3 rounded-full bg-yellow-400/70" /><i className="h-3 w-3 rounded-full bg-emerald-400/70" /></div>
            <div className="space-y-3 text-sm">
              <div className="ml-auto max-w-md rounded-xl bg-neon/20 p-3">{t("Summarize the attached sales.xlsx and chart revenue by region.", "لخّص ملف sales.xlsx المرفق وارسم الإيراد حسب المنطقة.")}</div>
              <div className="max-w-xl rounded-xl bg-white/5 p-3">{t("Revenue is concentrated in 3 regions. North leads with 41%. I computed the charts directly from your sheet (4 charts ready), and the summary below only uses numbers from the file.", "الإيراد متركز في 3 مناطق، والشمال الأول بـ 41%. الرسوم اتحسبت من شيتك مباشرة (4 رسوم جاهزة)، والملخص تحت بيستخدم أرقام الملف بس.")}</div>
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="f">
          <h2 id="f" className="mb-8 text-center text-3xl font-bold">{t("Everything in one place", "كل حاجة في مكان واحد")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(([Icon, en, ar, den, dar]) => (
              <div key={en} className="card transition hover:border-neon/40"><Icon className="mb-3 h-6 w-6 text-neon-soft" aria-hidden /><h3 className="mb-1 text-lg font-semibold">{t(en, ar)}</h3><p className="text-sm text-slate-400">{t(den, dar)}</p></div>
            ))}
          </div>
        </section>
        <section className="mx-auto max-w-3xl px-4 text-center">
          <div className="card glow"><h2 className="text-2xl font-bold">{t("Honest by design", "صادقة بالتصميم")}</h2>
            <p className="mt-2 text-slate-400">{t("If no model is running, NEXORA tells you. It never invents an answer to look busy. Every dependency is listed with its price and limits in FREE_SERVICES.md.", "لو مفيش موديل شغال، نيكسورا بتقولك. عمرها ما تخترع إجابة عشان تبان شغالة. وكل خدمة مستخدمة مكتوبة بسعرها وحدودها في FREE_SERVICES.md.")}</p></div>
        </section>
      </main>
      <Footer />
    </>
  );
}
