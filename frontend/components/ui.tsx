"use client";
import { AlertCircle, CheckCircle2, Loader2, Inbox } from "lucide-react";

export function Spinner({ label = "Loading" }: { label?: string }) {
  return <div role="status" className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" />{label}...</div>;
}
export function ErrorBox({ error }: { error?: string | null }) {
  if (!error) return null;
  return <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>;
}
export function Success({ text }: { text?: string | null }) {
  if (!text) return null;
  return <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{text}</div>;
}
export function Empty({ title, hint }: { title: string; hint?: string }) {
  return <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-white/10 p-10 text-center"><Inbox className="h-8 w-8 text-slate-500" /><p className="font-medium text-white">{title}</p>{hint && <p className="text-sm text-slate-400">{hint}</p>}</div>;
}
export function Meter({ label, used, limit, fmt }: { label: string; used: number; limit: number; fmt?: (n: number) => string }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const f = fmt || String;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-slate-400"><span>{label}</span><span>{f(used)} / {f(limit)}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full rounded-full ${pct > 90 ? "bg-red-400" : "bg-gradient-to-r from-neon to-neon-cyan"}`} style={{ width: pct + "%" }} />
      </div>
    </div>
  );
}
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-wide text-white">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7c5cff" /><stop offset="1" stopColor="#22d3ee" /></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#lg)" /><path d="M18 46V18l28 28V18" stroke="#05060d" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      NEXORA
    </span>
  );
}
