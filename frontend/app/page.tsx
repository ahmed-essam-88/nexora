import Link from "next/link";
import { BarChart3, Bot, Code2, FileText, FolderKanban, Image as Img, Lock, Search, Share2, Sparkles, Server, CreditCard } from "lucide-react";
import { Footer, PublicNav } from "@/components/PublicNav";

const features = [
  [Bot, "Assistant chat with memory", "Five assistant modes: general, coding, writing, research and data analyst. Full history, search and favorites."],
  [FileText, "Documents that answer back", "Upload PDF, DOCX, CSV or XLSX. Summarize, ask questions, and see which passages the answer came from."],
  [BarChart3, "Real charts from your data", "Charts are computed from your files, not guessed by a model. Export them with the analysis."],
  [Code2, "Code review and debugging", "Explain, review and fix code in the same workspace."],
  [FolderKanban, "Project workspaces", "Keep conversations and files together per project."],
  [Share2, "Sharing with permissions", "View-only or comment links with expiry. Revoke any time."],
  [Img, "Image generation", "Through your own local Stable Diffusion server. Clearly off when not configured."],
  [Search, "Search everything", "Find any message in any past conversation."],
  [CreditCard, "Owner-controlled billing", "Cash, bank transfer or your own gateway. Every payment goes to you. No commission."],
  [Lock, "Secure by default", "Argon2id passwords, HTTP-only sessions, CSRF protection, role-based access."],
  [Server, "Open models", "Self-host it with Ollama and open models: CPU works, no API keys, no bills. The hosted demo uses a free shared service."],
  [Sparkles, "Admin console", "Users, plans, usage, model providers, reports, revenue and API errors in one place."],
] as const;

export default function Home() {
  return (
    <>
      <PublicNav />
      <main id="main">
        <section className="mx-auto max-w-6xl px-4 pb-10 pt-20 text-center">
          <span className="badge animate-fadeUp">Open source · self-hosted · zero subscriptions</span>
          <h1 className="mx-auto mt-6 max-w-3xl animate-fadeUp text-5xl font-bold leading-tight md:text-6xl">
            One workspace for <span className="bg-gradient-to-r from-neon-soft to-neon-cyan bg-clip-text text-transparent">documents, data and chat</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-400">NEXORA brings chat, document analysis, charts, projects and billing together. It works with open-source models; the hosted demo sends what you type to a free shared service.</p>
          <div className="mt-8 flex justify-center gap-3">
            <Link href="/register" className="btn-primary px-6 py-3 text-base">Create free account</Link>
            <Link href="/docs" className="btn-ghost px-6 py-3 text-base">Read the docs</Link>
          </div>
          <div className="glow mx-auto mt-14 max-w-4xl animate-float rounded-2xl border border-white/10 bg-ink-800/70 p-4 text-left">
            <p className="mb-2 text-xs text-slate-500">Example conversation (illustrative, not real output)</p><div className="mb-3 flex gap-1.5"><i className="h-3 w-3 rounded-full bg-red-400/70" /><i className="h-3 w-3 rounded-full bg-yellow-400/70" /><i className="h-3 w-3 rounded-full bg-emerald-400/70" /></div>
            <div className="space-y-3 text-sm">
              <div className="ml-auto max-w-md rounded-xl bg-neon/20 p-3">Summarize the attached sales.xlsx and chart revenue by region.</div>
              <div className="max-w-xl rounded-xl bg-white/5 p-3">Revenue is concentrated in 3 regions. North leads with 41%. I computed the charts directly from your sheet (4 charts ready), and the summary below only uses numbers from the file.</div>
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="f">
          <h2 id="f" className="mb-8 text-center text-3xl font-bold">Everything in one place</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(([Icon, t, d]) => (
              <div key={t} className="card transition hover:border-neon/40"><Icon className="mb-3 h-6 w-6 text-neon-soft" aria-hidden /><h3 className="mb-1 text-lg font-semibold">{t}</h3><p className="text-sm text-slate-400">{d}</p></div>
            ))}
          </div>
        </section>
        <section className="mx-auto max-w-3xl px-4 text-center">
          <div className="card glow"><h2 className="text-2xl font-bold">Honest by design</h2>
            <p className="mt-2 text-slate-400">If no model is running, NEXORA tells you. It never invents an answer to look busy. Every dependency is listed with its price and limits in FREE_SERVICES.md.</p></div>
        </section>
      </main>
      <Footer />
    </>
  );
}
