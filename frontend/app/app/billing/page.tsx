"use client";
import { useEffect, useState } from "react";
import { ErrorBox, Meter, Spinner, Success } from "@/components/ui";
import { api, fmtBytes } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Billing() {
  const { me, refresh } = useAuth();
  const [plans, setPlans] = useState<any[]>([]); const [methods, setMethods] = useState<any>(null); const [orders, setOrders] = useState<any[] | null>(null);
  const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [ref, setRef] = useState<Record<number, string>>({}); const [info, setInfo] = useState<string | null>(null);
  const load = () => { api("/billing/orders").then(setOrders).catch((e) => setErr(e.message)); refresh(); };
  useEffect(() => { api("/plans").then(setPlans); api("/billing/methods").then(setMethods); load(); }, []); // eslint-disable-line
  async function buy(code: string, method: string) { setErr(null); setOk(null); try { const r = await api("/billing/orders", { body: { plan_code: code, method } }); setInfo(r.bank_instructions || null); setOk(`Order #${r.id} created. ${method === "cash" ? "The owner will confirm your cash payment." : method === "bank_transfer" ? "Transfer the amount, then submit your reference below." : ""}`); if (r.checkout_url) location.href = r.checkout_url; load(); } catch (e: any) { setErr(e.message); } }
  async function submitRef(id: number) { try { await api(`/billing/orders/${id}/reference`, { body: { reference: ref[id] } }); setOk("Reference submitted. Waiting for the owner to verify."); load(); } catch (e: any) { setErr(e.message); } }
  if (!me) return <Spinner />;
  const u = me.usage;
  return (
    <div className="space-y-6"><h1 className="text-3xl font-bold">Billing and plan</h1><ErrorBox error={err} /><Success text={ok} />
      <div className="card space-y-3"><h2 className="font-semibold">Current plan: {u.plan.name}</h2><Meter label="Messages" used={u.messages.used} limit={u.messages.limit} /><Meter label="Images" used={u.images.used} limit={u.images.limit} /><Meter label="Storage" used={u.storage.used_bytes} limit={u.storage.limit_bytes} fmt={fmtBytes} /></div>
      {info && <div className="card"><p className="label">Bank transfer instructions</p><p className="whitespace-pre-wrap text-sm">{info}</p></div>}
      <div className="grid gap-4 md:grid-cols-3">{plans.filter((p) => p.price_cents > 0).map((p) => <div key={p.code} className="card"><h3 className="text-lg font-bold">{p.name}</h3><p className="my-2 text-3xl font-bold">{(p.price_cents / 100).toFixed(0)} <span className="text-sm font-normal text-slate-400">{p.currency}/month</span></p>
        <p className="mb-3 text-sm text-slate-400">{p.monthly_messages.toLocaleString()} messages, {p.monthly_images} images, {p.storage_mb} MB</p>
        {u.plan.code === p.code ? <span className="badge">Current plan</span> : <div className="flex flex-wrap gap-2">
          {methods?.bank_transfer && <button className="btn-primary" onClick={() => buy(p.code, "bank_transfer")}>Bank transfer</button>}
          {methods?.cash && <button className="btn-ghost" onClick={() => buy(p.code, "cash")}>Cash</button>}
          {methods?.gateway && <button className="btn-ghost" onClick={() => buy(p.code, "gateway")}>Pay online</button>}</div>}</div>)}</div>
      <div className="card overflow-x-auto"><h2 className="mb-3 font-semibold">Orders</h2>{!orders ? <Spinner /> : orders.length === 0 ? <p className="text-sm text-slate-500">No orders yet.</p> :
        <table className="w-full"><thead><tr>{["#", "Plan", "Amount", "Status", "Payment", ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody>{orders.map((o) => <tr key={o.id} className="border-t border-white/5">
          <td className="td">{o.id}</td><td className="td">{o.plan}</td><td className="td">{o.amount}</td><td className="td"><span className="badge">{o.status}</span></td><td className="td text-xs">{o.payment?.method} · {o.payment?.status}</td>
          <td className="td">{o.payment?.method === "bank_transfer" && ["pending", "rejected"].includes(o.payment.status) ? <span className="flex gap-2"><input aria-label="Transfer reference" className="input w-40" placeholder="Transfer reference" value={ref[o.id] || ""} onChange={(e) => setRef({ ...ref, [o.id]: e.target.value })} /><button className="btn-ghost" onClick={() => submitRef(o.id)}>Submit</button></span> : <a className="btn-ghost" href={`/api/billing/orders/${o.id}/invoice`}>Invoice</a>}</td></tr>)}</tbody></table>}</div>
    </div>
  );
}
