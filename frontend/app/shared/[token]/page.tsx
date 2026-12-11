"use client";
import Link from "next/link";
import { useLang } from "@/lib/lang";
import { useEffect, useState } from "react";
import { ErrorBox, Logo, Spinner, Success } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";

export default function Shared({ params }: { params: { token: string } }) {
  const { t } = useLang();
  const [d, setD] = useState<any>(null); const [err, setErr] = useState<string | null>(null);
  const [author, setAuthor] = useState(""); const [body, setBody] = useState(""); const [sent, setSent] = useState(false);
  const load = () => api(`/shared/${params.token}`).then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line
  async function comment(e: React.FormEvent) { e.preventDefault(); try { await api(`/shared/${params.token}/comments`, { body: { author, body } }); setBody(""); setSent(true); load(); } catch (e: any) { setErr(e.message); } }
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/"><Logo /></Link>
      <div className="mt-6 space-y-4">
        <ErrorBox error={err} />{!d && !err && <Spinner />}
        {d && <>
          <h1 className="text-2xl font-bold">{d.title}</h1><span className="badge">{d.permission === "comment" ? t("You can comment", "تقدر تعلّق") : t("View only", "مشاهدة بس")}</span>
          {d.messages.map((m: any, i: number) => <div key={i} className={`card whitespace-pre-wrap text-sm ${m.role === "user" ? "ml-10 border-neon/30" : "mr-10"}`}><p className="label">{m.role}</p>{m.content}</div>)}
          {d.comments.length > 0 && <div><h2 className="mb-2 font-semibold">{t("Comments", "التعليقات")}</h2>{d.comments.map((c: any, i: number) => <p key={i} className="text-sm"><b>{c.author}</b> <span className="text-slate-500">{fmtDate(c.created_at)}</span><br />{c.body}</p>)}</div>}
          {d.permission === "comment" && <form onSubmit={comment} className="card space-y-3"><Success text={sent ? t("Comment sent", "التعليق اتبعت") : null} />
            <div><label className="label" htmlFor="a">{t("Your name", "اسمك")}</label><input id="a" required className="input" value={author} onChange={(e) => setAuthor(e.target.value)} /></div>
            <div><label className="label" htmlFor="b">{t("Comment", "التعليق")}</label><textarea id="b" required className="input" rows={3} value={body} onChange={(e) => setBody(e.target.value)} /></div>
            <button className="btn-primary">{t("Post comment", "ابعت التعليق")}</button></form>}
        </>}
      </div>
    </main>
  );
}
