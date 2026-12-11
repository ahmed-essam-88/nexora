"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/lang";
import { ErrorBox, Meter, Spinner, Success } from "@/components/ui";
import { api, fmtBytes } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Billing() {
  const { t } = useLang();
  const { me, refresh } = useAuth();
  const [plans, setPlans] = useState<any[]>([]); const [methods, setMethods] = useState<any>(null); const [orders, setOrders] = useState<any[] | null>(null);
  const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [ref, setRef] = useState<Record<number, string>>({}); const [info, setInfo] = useState<string | null>(null);
  const load = () => { api("/billing/orders").then(setOrders).catch((e) => setErr(e.message)); refresh(); };
  useEffect(() => { api("/plans").then(setPlans); api("/billing/methods").then(setMethods); load(); }, []); // eslint-disable-line
  async function buy(code: string, method: string) { setErr(null); setOk(null); try { const r = await api("/billing/orders", { body: { plan_code: code, method } }); setInfo(r.bank_instructions || null); setOk(t(`Order #${r.id} created. ${method === "cash" ? "The owner will confirm your cash payment." : method === "bank_transfer" ? "Transfer the amount, then submit your reference below." : ""}`, `تم عمل طلب #${r.id}. ${method === "cash" ? "المالك هيأكد دفع الكاش." : method === "bank_transfer" ? "حوّل المبلغ وبعدها ابعت رقم التحويل تحت." : ""}`)); if (r.checkout_url) location.href = r.checkout_url; load(); } catch (e: any) { setErr(e.message); } }
  async function submitRef(id: number) { try { await api(`/billing/orders/${id}/reference`, { body: { reference: ref[id] } }); setOk(t("Reference submitted. Waiting for the owner to verify.", "رقم التحويل اتبعت. في انتظار تأكيد المالك.")); load(); } catch (e: any) { setErr(e.message); } }
  if (!me) return <Spinner />;
  const u = me.usage;
  return (
    <div className="space-y-6"><h1 className="text-3xl font-bold">{t("Billing and plan", "الفوترة والخطة")}</h1><ErrorBox error={err} /><Success text={ok} />
      <div className="card space-y-3"><h2 className="font-semibold">{t("Current plan", "الخطة الحالية")}: {u.plan.name}</h2><Meter label={t("Messages", "الرسائل")} used={u.messages.used} limit={u.messages.limit} /><Meter label={t("Images", "الصور")} used={u.images.used} limit={u.images.limit} /><Meter label={t("Storage", "المساحة")} used={u.storage.used_bytes} limit={u.storage.limit_bytes} fmt={fmtBytes} /></div>
      {info && <div className="card"><p className="label">{t("Bank transfer instructions", "تعليمات التحويل البنكي")}</p><p className="whitespace-pre-wrap text-sm">{info}</p></div>}
      <div className="grid gap-4 md:grid-cols-3">{plans.filter((p) => p.price_cents > 0).map((p) => <div key={p.code} className="card"><h3 className="text-lg font-bold">{p.name}</h3><p className="my-2 text-3xl font-bold">{(p.price_cents / 100).toFixed(0)} <span className="text-sm font-normal text-slate-400">{p.currency}{t("/month", "/شهر")}</span></p>
        <p className="mb-3 text-sm text-slate-400">{p.monthly_messages.toLocaleString()} {t("messages", "رسالة")}, {p.monthly_images} {t("images", "صورة")}, {p.storage_mb} MB</p>
        {u.plan.code === p.code ? <span className="badge">{t("Current plan", "الخطة الحالية")}</span> : <div className="flex flex-wrap gap-2">
          {methods?.bank_transfer && <button className="btn-primary" onClick={() => buy(p.code, "bank_transfer")}>{t("Bank transfer", "تحويل بنكي")}</button>}
          {methods?.cash && <button className="btn-ghost" onClick={() => buy(p.code, "cash")}>{t("Cash", "كاش")}</button>}
          {methods?.gateway && <button className="btn-ghost" onClick={() => buy(p.code, "gateway")}>{t("Pay online", "دفع أونلاين")}</button>}</div>}</div>)}</div>
      <div className="card overflow-x-auto"><h2 className="mb-3 font-semibold">{t("Orders", "الطلبات")}</h2>{!orders ? <Spinner /> : orders.length === 0 ? <p className="text-sm text-slate-500">{t("No orders yet.", "مفيش طلبات لسه.")}</p> :
        <table className="w-full"><thead><tr>{[ "#", t("Plan", "الخطة"), t("Amount", "المبلغ"), t("Status", "الحالة"), t("Payment", "الدفع"), ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody>{orders.map((o) => <tr key={o.id} className="border-t border-white/5">
          <td className="td">{o.id}</td><td className="td">{o.plan}</td><td className="td">{o.amount}</td><td className="td"><span className="badge">{o.status}</span></td><td className="td text-xs">{o.payment?.method} · {o.payment?.status}</td>
          <td className="td">{o.payment?.method === "bank_transfer" && ["pending", "rejected"].includes(o.payment.status) ? <span className="flex gap-2"><input aria-label="Transfer reference" className="input w-40" placeholder={t("Transfer reference", "رقم التحويل")} value={ref[o.id] || ""} onChange={(e) => setRef({ ...ref, [o.id]: e.target.value })} /><button className="btn-ghost" onClick={() => submitRef(o.id)}>{t("Submit", "ابعت")}</button></span> : <a className="btn-ghost" href={`/api/billing/orders/${o.id}/invoice`}>{t("Invoice", "الفاتورة")}</a>}</td></tr>)}</tbody></table>}</div>
    </div>
  );
}
