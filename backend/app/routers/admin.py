import csv
import io
import json
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import ai
from ..db import get_db
from ..models import (AIProvider, ApiLog, AuditLog, Conversation, FileRec, Message, Order, Outbox, Payment, Plan, Refund, Report,
                      UsageEvent, User, UserSession, now)
from ..security import hash_password, require_admin
from ..services import DEFAULT_SETTINGS, all_settings, audit, money, notify, set_setting, usage_summary

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)])


class UserPatch(BaseModel):
    role: str | None = Field(default=None, pattern="^(user|premium|admin)$")
    is_active: bool | None = None
    plan_code: str | None = None
    email_verified: bool | None = None


class PlanIn(BaseModel):
    code: str = Field(pattern="^[a-z0-9_-]{2,40}$")
    name: str
    price_cents: int = Field(ge=0)
    currency: str = "USD"
    monthly_messages: int = Field(ge=0)
    monthly_images: int = Field(ge=0)
    storage_mb: int = Field(ge=1)
    max_upload_mb: int = Field(ge=1)
    description: str = ""
    active: bool = True


class ProviderIn(BaseModel):
    name: str
    kind: str = Field(pattern="^(ollama|openai_compatible)$")
    base_url: str
    default_model: str = ""
    api_key_env: str = ""
    enabled: bool = True
    is_default: bool = False
    max_tokens: int = Field(default=1024, ge=16, le=32000)
    temperature: float = Field(default=0.7, ge=0, le=2)


class ReportPatch(BaseModel):
    status: str = Field(pattern="^(open|reviewing|resolved|dismissed)$")
    resolution: str = ""


class RefundIn(BaseModel):
    amount_cents: int | None = None
    reason: str = ""


class VerifyIn(BaseModel):
    approve: bool


@router.get("/users")
def users(q: str = "", db: Session = Depends(get_db)):
    qq = db.query(User)
    if q:
        qq = qq.filter(User.email.ilike(f"%{q}%"))
    out = []
    for u in qq.order_by(User.id.desc()).limit(200):
        out.append({"id": u.id, "email": u.email, "name": u.name, "role": u.role, "is_active": u.is_active, "email_verified": u.email_verified,
                    "plan": u.plan.code if u.plan else None, "created_at": u.created_at,
                    "messages": usage_summary(db, u)["messages"]["used"]})
    return out


@router.patch("/users/{uid}")
def patch_user(uid: int, data: UserPatch, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    u = db.get(User, uid)
    if not u:
        raise HTTPException(404, "User not found")
    if uid == admin.id and (data.role not in (None, "admin") or data.is_active is False):
        raise HTTPException(400, "You cannot demote or disable your own account")
    if data.role is not None:
        u.role = data.role
    if data.is_active is not None:
        u.is_active = data.is_active
        if not data.is_active:
            db.query(UserSession).filter_by(user_id=uid).delete()
    if data.email_verified is not None:
        u.email_verified = data.email_verified
    if data.plan_code:
        p = db.query(Plan).filter_by(code=data.plan_code).first()
        if not p:
            raise HTTPException(404, "Plan not found")
        u.plan_id = p.id
    db.commit()
    audit(db, admin.id, "user_patch", f"user={uid} {data.model_dump(exclude_none=True)}")
    return {"ok": True}


@router.get("/overview")
def overview(db: Session = Depends(get_db)):
    since = now() - timedelta(days=14)
    ev = db.query(UsageEvent).filter(UsageEvent.created_at >= since).all()
    daily: dict = {}
    for e in ev:
        d = e.created_at.strftime("%Y-%m-%d")
        x = daily.setdefault(d, {"day": d, "requests": 0, "errors": 0, "tokens": 0})
        x["requests"] += 1
        x["errors"] += e.status == "error"
        x["tokens"] += e.tokens_in + e.tokens_out
    paid = db.query(func.coalesce(func.sum(Order.amount_cents), 0)).filter_by(status="paid").scalar()
    return {"users": db.query(User).count(), "premium": db.query(User).filter(User.role == "premium").count(),
            "conversations": db.query(Conversation).count(), "messages": db.query(Message).count(),
            "files": db.query(FileRec).count(), "open_reports": db.query(Report).filter_by(status="open").count(),
            "revenue_cents": int(paid), "daily": [daily[k] for k in sorted(daily)]}


@router.get("/usage")
def usage(db: Session = Depends(get_db)):
    rows = (db.query(UsageEvent.model, UsageEvent.kind, func.count(UsageEvent.id), func.sum(UsageEvent.tokens_in), func.sum(UsageEvent.tokens_out),
                     func.avg(UsageEvent.latency_ms)).group_by(UsageEvent.model, UsageEvent.kind).all())
    top = (db.query(User.email, func.count(UsageEvent.id)).join(UsageEvent, UsageEvent.user_id == User.id)
           .group_by(User.email).order_by(func.count(UsageEvent.id).desc()).limit(10).all())
    errs = db.query(UsageEvent).filter_by(status="error").order_by(UsageEvent.id.desc()).limit(25).all()
    return {"by_model": [{"model": m or "-", "kind": k, "requests": c, "tokens_in": int(a or 0), "tokens_out": int(b or 0), "avg_ms": int(l or 0)} for m, k, c, a, b, l in rows],
            "top_users": [{"email": e, "requests": c} for e, c in top],
            "recent_errors": [{"at": e.created_at, "kind": e.kind, "error": e.error} for e in errs]}


@router.get("/api-usage")
def api_usage(db: Session = Depends(get_db)):
    since = now() - timedelta(hours=24)
    rows = (db.query(ApiLog.path, func.count(ApiLog.id), func.avg(ApiLog.latency_ms)).filter(ApiLog.created_at >= since)
            .group_by(ApiLog.path).order_by(func.count(ApiLog.id).desc()).limit(20).all())
    errors = db.query(ApiLog).filter(ApiLog.status >= 500, ApiLog.created_at >= since).order_by(ApiLog.id.desc()).limit(25).all()
    total = db.query(func.count(ApiLog.id)).filter(ApiLog.created_at >= since).scalar()
    err_n = db.query(func.count(ApiLog.id)).filter(ApiLog.status >= 500, ApiLog.created_at >= since).scalar()
    return {"last_24h": {"requests": total, "server_errors": err_n},
            "top_paths": [{"path": p, "requests": c, "avg_ms": int(a or 0)} for p, c, a in rows],
            "recent_errors": [{"at": e.created_at, "method": e.method, "path": e.path, "status": e.status} for e in errors]}


# plans
def plan_out(p: Plan):
    return {c: getattr(p, c) for c in ("id", "code", "name", "price_cents", "currency", "monthly_messages", "monthly_images", "storage_mb", "max_upload_mb", "description", "active")}


@router.get("/plans")
def plans(db: Session = Depends(get_db)):
    return [plan_out(p) for p in db.query(Plan).order_by(Plan.price_cents)]


@router.put("/plans")
def upsert_plan(data: PlanIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    p = db.query(Plan).filter_by(code=data.code).first() or Plan(code=data.code)
    for k, v in data.model_dump().items():
        setattr(p, k, v)
    db.add(p)
    db.commit()
    audit(db, admin.id, "plan_upsert", data.code)
    return plan_out(p)


# reports
@router.get("/reports")
def reports(status: str = "", db: Session = Depends(get_db)):
    q = db.query(Report)
    if status:
        q = q.filter_by(status=status)
    return [{"id": r.id, "user_id": r.user_id, "kind": r.kind, "target": r.target, "body": r.body, "status": r.status,
             "resolution": r.resolution, "created_at": r.created_at} for r in q.order_by(Report.id.desc()).limit(200)]


@router.patch("/reports/{rid}")
def patch_report(rid: int, data: ReportPatch, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    r = db.get(Report, rid)
    if not r:
        raise HTTPException(404, "Report not found")
    r.status, r.resolution = data.status, data.resolution
    db.commit()
    if r.user_id and data.status in ("resolved", "dismissed"):
        notify(db, r.user_id, f"Your report #{r.id} was {data.status}", data.resolution)
    audit(db, admin.id, "report_patch", f"{rid}->{data.status}")
    return {"ok": True}


# settings
@router.get("/settings")
def get_settings(db: Session = Depends(get_db)):
    return all_settings(db)


@router.put("/settings")
def put_settings(data: dict, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    for k, v in data.items():
        if k not in DEFAULT_SETTINGS:
            raise HTTPException(400, f"Unknown setting: {k}")
        set_setting(db, k, str(v))
    audit(db, admin.id, "settings_update", ", ".join(data))
    return all_settings(db)


# providers
def prov_out(p: AIProvider):
    return {c: getattr(p, c) for c in ("id", "name", "kind", "base_url", "default_model", "api_key_env", "enabled", "is_default", "max_tokens", "temperature")}


@router.get("/providers")
def providers(db: Session = Depends(get_db)):
    return [{**prov_out(p), "status": ai.status(p)} for p in db.query(AIProvider).all()]


@router.put("/providers")
def upsert_provider(data: ProviderIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    p = db.query(AIProvider).filter_by(name=data.name).first() or AIProvider(name=data.name)
    for k, v in data.model_dump().items():
        setattr(p, k, v)
    if data.is_default:
        db.query(AIProvider).filter(AIProvider.name != data.name).update({"is_default": False})
    db.add(p)
    db.commit()
    audit(db, admin.id, "provider_upsert", data.name)
    return prov_out(p)


@router.delete("/providers/{pid}")
def del_provider(pid: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    db.query(AIProvider).filter_by(id=pid).delete()
    db.commit()
    audit(db, admin.id, "provider_delete", str(pid))
    return {"ok": True}


# payments
def mark_paid(db, pay: Payment, admin_id):
    if pay.status == "verified":
        return
    pay.status, pay.verified_by = "verified", admin_id
    o = pay.order
    o.status = "paid"
    u = db.get(User, o.user_id)
    u.plan_id = o.plan_id
    if u.role == "user":
        u.role = "premium"
    db.commit()
    notify(db, u.id, "Payment confirmed", f"Your {o.plan.name} plan is now active.")
    audit(db, admin_id, "payment_verified", f"payment={pay.id} order={o.id}")


@router.get("/payments")
def payments(status: str = "", db: Session = Depends(get_db)):
    q = db.query(Payment)
    if status:
        q = q.filter_by(status=status)
    return [{"id": p.id, "order_id": p.order_id, "user": p.order.user.email, "plan": p.order.plan.name, "method": p.method, "status": p.status,
             "reference": p.reference, "amount": money(p.amount_cents, p.order.currency), "created_at": p.created_at}
            for p in q.order_by(Payment.id.desc()).limit(200)]


@router.post("/payments/{pid}/verify")
def verify_payment(pid: int, data: VerifyIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    p = db.get(Payment, pid)
    if not p:
        raise HTTPException(404, "Payment not found")
    if p.method == "gateway":
        raise HTTPException(400, "Gateway payments are confirmed only by the gateway's signed webhook")
    if p.method == "bank_transfer" and p.status == "pending":
        raise HTTPException(400, "The customer has not submitted a transfer reference yet")
    if data.approve:
        mark_paid(db, p, admin.id)
    else:
        p.status = "rejected"
        db.commit()
        notify(db, p.order.user_id, "Payment rejected", f"We could not confirm payment for order #{p.order_id}.")
        audit(db, admin.id, "payment_rejected", str(pid))
    return {"ok": True, "status": p.status}


@router.post("/payments/{pid}/refund")
def refund(pid: int, data: RefundIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    p = db.get(Payment, pid)
    if not p or p.status != "verified":
        raise HTTPException(400, "Only verified payments can be refunded")
    amt = data.amount_cents or p.amount_cents
    if amt > p.amount_cents:
        raise HTTPException(400, "Refund exceeds payment amount")
    db.add(Refund(payment_id=p.id, amount_cents=amt, reason=data.reason, created_by=admin.id))
    p.status = "refunded"
    p.order.status = "refunded"
    u = db.get(User, p.order.user_id)
    free = db.query(Plan).filter_by(code="free").first()
    u.plan_id = free.id if free else None
    if u.role == "premium":
        u.role = "user"
    db.commit()
    notify(db, u.id, "Refund recorded", f"{money(amt, p.order.currency)} refunded for order #{p.order_id}. Money is returned by the owner outside this app.")
    audit(db, admin.id, "refund", f"payment={pid} amount={amt}")
    return {"ok": True}


@router.get("/revenue")
def revenue(db: Session = Depends(get_db)):
    paid = db.query(Payment).filter(Payment.status.in_(["verified", "refunded"])).all()
    refunded = db.query(func.coalesce(func.sum(Refund.amount_cents), 0)).scalar()
    by_month: dict = {}
    for p in paid:
        m = p.created_at.strftime("%Y-%m")
        by_month[m] = by_month.get(m, 0) + p.amount_cents
    by_method: dict = {}
    for p in paid:
        by_method[p.method] = by_method.get(p.method, 0) + p.amount_cents
    s = all_settings(db)
    return {"owner": s["owner_business_name"] or "(not set: configure in Settings)", "currency": s["owner_currency"],
            "gross_cents": sum(p.amount_cents for p in paid), "refunded_cents": int(refunded),
            "net_cents": sum(p.amount_cents for p in paid) - int(refunded),
            "by_month": [{"month": k, "cents": v} for k, v in sorted(by_month.items())],
            "by_method": [{"method": k, "cents": v} for k, v in by_method.items()],
            "note": "All payments are collected by the owner (bank transfer / cash / the owner's own gateway account). NEXORA takes no commission."}


@router.get("/revenue.csv")
def revenue_csv(db: Session = Depends(get_db)):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["payment_id", "order_id", "customer", "plan", "method", "status", "amount", "created_at"])
    for p in db.query(Payment).order_by(Payment.id):
        w.writerow([p.id, p.order_id, p.order.user.email, p.order.plan.code, p.method, p.status, p.amount_cents / 100, p.created_at.isoformat()])
    return Response(buf.getvalue(), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="revenue.csv"'})


@router.get("/outbox")
def outbox(db: Session = Depends(get_db)):
    return [{"id": o.id, "to": o.to_email, "subject": o.subject, "body": o.body, "status": o.status, "created_at": o.created_at}
            for o in db.query(Outbox).order_by(Outbox.id.desc()).limit(50)]


@router.get("/audit")
def audit_log(db: Session = Depends(get_db)):
    return [{"id": a.id, "actor_id": a.actor_id, "action": a.action, "detail": a.detail, "created_at": a.created_at}
            for a in db.query(AuditLog).order_by(AuditLog.id.desc()).limit(100)]


@router.post("/users/{uid}/reset-password-link")
def admin_reset(uid: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Lets an admin issue a one-time reset link directly when no email server is configured."""
    from ..models import EmailToken
    from ..security import new_token, sha
    from ..config import settings
    u = db.get(User, uid)
    if not u:
        raise HTTPException(404, "User not found")
    tok = new_token()
    db.add(EmailToken(user_id=u.id, kind="reset", token_hash=sha(tok), expires_at=now() + timedelta(hours=1)))
    db.commit()
    audit(db, admin.id, "admin_reset_link", f"user={uid}")
    return {"url": f"{settings.app_url}/reset-password?token={tok}", "expires_in_minutes": 60}
