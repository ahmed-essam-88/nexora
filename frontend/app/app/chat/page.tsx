"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/lang";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Paperclip, Plus, Send, Share2, Star, Trash2 } from "lucide-react";
import { ErrorBox, Spinner, Success } from "@/components/ui";
import { api, streamChat } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const MODES = ["general", "coding", "writing", "research", "data"];

function Chat() {
  const { t } = useLang();
  const router = useRouter(); const sp = useSearchParams(); const { refresh } = useAuth();
  const cid = sp.get("c") ? Number(sp.get("c")) : null;
  const [convs, setConvs] = useState<any[]>([]); const [conv, setConv] = useState<any>(null);
  const [input, setInput] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [live, setLive] = useState(""); const [ai, setAi] = useState<any>(null); const [files, setFiles] = useState<any[]>([]); const [attach, setAttach] = useState<number[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null); const [perm, setPerm] = useState("view"); const [days, setDays] = useState("");
  const [prompts, setPrompts] = useState<any[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const x = sessionStorage.getItem("nexora_prefill"); if (x) { setInput(x); sessionStorage.removeItem("nexora_prefill"); } }, []);

  const loadList = useCallback(() => api("/conversations").then(setConvs).catch((e) => setErr(e.message)), []);
  useEffect(() => { loadList(); api("/ai/status").then(setAi).catch(() => {}); api("/files").then(setFiles).catch(() => {}); api("/prompts").then(setPrompts).catch(() => {}); }, [loadList]);
  useEffect(() => { setShareUrl(null); if (cid) api(`/conversations/${cid}`).then(setConv).catch((e) => setErr(e.message)); else setConv(null); }, [cid]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [conv, live]);

  async function newChat(mode = sp.get("mode") || "general") {
    const c = await api("/conversations", { body: { mode } }); await loadList(); router.push(`/app/chat?c=${c.id}`); return c;
  }
  async function send(e?: React.FormEvent) {
    e?.preventDefault(); if (!input.trim() || busy) return;
    setErr(null); setBusy(true);
    const text = input; setInput("");
    try {
      let c = conv; if (!c) c = await newChat();
      setConv({ ...c, messages: [...(c.messages || []), { id: -1, role: "user", content: text }] }); setLive("");
      await streamChat(c.id, text, attach, (d) => setLive((x) => x + d));
      setLive(""); setConv(await api(`/conversations/${c.id}`)); loadList(); refresh();
    } catch (e: any) { setErr(e.message); setInput(text); if (conv) setConv(await api(`/conversations/${conv.id}`)); setLive(""); }
    finally { setBusy(false); }
  }
  async function patch(p: any) { const c = await api(`/conversations/${conv.id}`, { method: "PATCH", body: p }); setConv({ ...conv, ...c }); loadList(); }
  async function del() { if (!confirm(t("Delete this conversation?", "تحذف المحادثة دي؟"))) return; await api(`/conversations/${conv.id}`, { method: "DELETE" }); await loadList(); router.push("/app/chat"); }
  async function share() { const r = await api(`/conversations/${conv.id}/share`, { body: { permission: perm, expires_in_days: days ? Number(days) : null } }); setShareUrl(location.origin + "/shared/" + r.token); }
  async function savePrompt() { if (!input.trim()) return; await api("/prompts", { body: { title: input.slice(0, 40), content: input, mode: conv?.mode || "general" } }); setPrompts(await api("/prompts")); }

  const noModel = ai && (!ai.available || !ai.default_model_installed);
  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <aside className="card space-y-2 lg:h-[78vh] lg:overflow-y-auto" aria-label="Conversations">
        <button className="btn-primary w-full" onClick={() => newChat()}><Plus className="h-4 w-4" />{t("New chat", "محادثة جديدة")}</button>
        {convs.length === 0 && <p className="p-2 text-sm text-slate-500">{t("No conversations yet.", "مفيش محادثات لسه.")}</p>}
        {convs.map((c) => <button key={c.id} onClick={() => router.push(`/app/chat?c=${c.id}`)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm ${c.id === cid ? "bg-neon/20 text-white" : "text-slate-300 hover:bg-white/5"}`}>
          {c.favorite && <Star className="h-3 w-3 fill-yellow-300 text-yellow-300" aria-label="favorite" />}<span className="truncate">{c.title}</span></button>)}
      </aside>
      <section className="card flex min-h-[78vh] flex-col">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {conv ? <>
            <select aria-label="Assistant mode" className="input w-auto" value={conv.mode} onChange={(e) => patch({ mode: e.target.value })}>{MODES.map((m) => <option key={m}>{m}</option>)}</select>
            <button className="btn-ghost" onClick={() => patch({ favorite: !conv.favorite })} aria-pressed={conv.favorite}><Star className={`h-4 w-4 ${conv.favorite ? "fill-yellow-300 text-yellow-300" : ""}`} />{t("Favorite", "مفضلة")}</button>
            <div className="group relative"><button className="btn-ghost"><Download className="h-4 w-4" />{t("Export", "تصدير")}</button>
              <div className="absolute z-10 hidden rounded-xl border border-white/10 bg-ink-900 p-1 group-focus-within:block group-hover:block">{["md", "pdf", "docx", "txt", "json"].map((f) => <a key={f} className="block rounded px-3 py-1 text-sm hover:bg-white/10" href={`/api/conversations/${conv.id}/export?format=${f}`}>{f.toUpperCase()}</a>)}</div></div>
            <button className="btn-ghost" onClick={del}><Trash2 className="h-4 w-4" />{t("Delete", "امسح")}</button>
          </> : <p className="text-sm text-slate-400">{t("Start typing to create a conversation. Pick a mode after it opens.", "ابدأ تكتب عشان تفتح محادثة، وبعدها اختار الوضع.")}</p>}
          <span className={`badge ml-auto ${noModel ? "border-red-500/40 text-red-300" : "border-emerald-500/40 text-emerald-300"}`} title={ai?.message}>{!ai ? t("Checking the assistant...", "بنتأكد من المساعد...") : noModel ? t("Assistant offline", "المساعد مش متاح") : t("Assistant ready", "المساعد جاهز") + ` · ${ai.models?.[0]?.name ?? ""}`}</span>
        </div>
        {noModel && <div className="mb-3"><ErrorBox error={ai.message + " You can still read your history, files and charts."} /></div>}
        {conv && <div className="mb-3 flex flex-wrap items-end gap-2 rounded-xl border border-white/10 p-2 text-sm">
          <Share2 className="h-4 w-4 text-slate-400" /><select aria-label="Share permission" className="input w-auto" value={perm} onChange={(e) => setPerm(e.target.value)}><option value="view">{t("View only", "مشاهدة بس")}</option><option value="comment">{t("Can comment", "يقدر يعلّق")}</option></select>
          <input aria-label="Expires in days" className="input w-32" placeholder={t("Expires (days)", "ينتهي بعد (أيام)")} inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />
          <button className="btn-ghost" onClick={share}>{t("Create share link", "اعمل لينك مشاركة")}</button>
          {shareUrl && <input readOnly aria-label="Share link" className="input flex-1" value={shareUrl} onFocus={(e) => e.target.select()} />}</div>}
        <div className="flex-1 space-y-3 overflow-y-auto" aria-live="polite">
          {!conv?.messages?.length && !live && <div className="py-16 text-center text-slate-500">{t("Ask anything. Attach files to ground answers in your documents.", "اسأل أي حاجة. ارفق ملفات عشان الإجابات تيجي من مستنداتك.")}</div>}
          {conv?.messages?.map((m: any, i: number) => <div key={m.id + "-" + i} className={`max-w-[85%] whitespace-pre-wrap rounded-2xl p-3 text-sm ${m.role === "user" ? "ml-auto bg-neon/25" : "bg-white/5"}`}>{m.content}</div>)}
          {live && <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-white/5 p-3 text-sm">{live}<span className="animate-pulse">|</span></div>}
          {busy && !live && <Spinner label="Thinking" />}
          <div ref={endRef} />
        </div>
        <ErrorBox error={err} />
        <form onSubmit={send} className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-2 text-xs">
            {files.filter((f) => f.has_text).slice(0, 8).map((f) => <button type="button" key={f.id} onClick={() => setAttach((a) => a.includes(f.id) ? a.filter((x) => x !== f.id) : [...a, f.id])} aria-pressed={attach.includes(f.id)} className={`badge ${attach.includes(f.id) ? "border-neon bg-neon/20 text-white" : ""}`}><Paperclip className="mr-1 h-3 w-3" />{f.filename}</button>)}
            {prompts.length > 0 && <select aria-label="Insert saved prompt" className="input w-auto py-1 text-xs" value="" onChange={(e) => setInput(prompts.find((p) => String(p.id) === e.target.value)?.content || "")}><option value="">{t("Saved prompts...", "برومبتات محفوظة...")}</option>{prompts.map((p) => <option key={p.id} value={p.id}>{p.favorite ? "★ " : ""}{p.title}</option>)}</select>}
          </div>
          <div className="flex gap-2"><textarea aria-label="Message" className="input" rows={2} value={input} onChange={(e) => setInput(e.target.value)} placeholder={t("Message NEXORA...", "اكتب لنيكسورا...")} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }} />
            <div className="flex flex-col gap-2"><button className="btn-primary" disabled={busy || !input.trim()} aria-label="Send"><Send className="h-4 w-4" /></button><button type="button" className="btn-ghost" onClick={savePrompt} title="Save as prompt" aria-label="Save as prompt"><Star className="h-4 w-4" /></button></div></div>
        </form>
      </section>
    </div>
  );
}
export default function Page() { return <Suspense fallback={<Spinner />}><Chat /></Suspense>; }
