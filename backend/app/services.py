"""Shared helpers: settings, usage limits, notifications, email, audit."""
import json
import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage

from sqlalchemy import func
from sqlalchemy.orm import Session

from .config import settings
from .models import AuditLog, Notification, Outbox, Plan, Setting, UsageEvent, User, FileRec

DEFAULT_SETTINGS = {
    "site_name": "NEXORA",
    "registration_open": "true",
    "email_verification_required": "false",
    "maintenance_mode": "false",
    "bank_instructions": "Set your bank transfer instructions in Admin > Settings.",
    "owner_business_name": "",
    "owner_currency": "USD",
    "cash_enabled": "true",
    "bank_transfer_enabled": "true",
    "gateway_enabled": "false",
    "gateway_name": "",
}


def get_setting(db: Session, key: str) -> str:
    row = db.get(Setting, key)
    return row.value if row else DEFAULT_SETTINGS.get(key, "")


def set_setting(db: Session, key: str, value: str):
    row = db.get(Setting, key)
    if row:
        row.value = value
    else:
        db.add(Setting(key=key, value=value))
    db.commit()


def all_settings(db: Session) -> dict:
    out = dict(DEFAULT_SETTINGS)
    for r in db.query(Setting).all():
        out[r.key] = r.value
    return out


def audit(db: Session, actor_id, action: str, detail: str = ""):
    db.add(AuditLog(actor_id=actor_id, action=action, detail=detail))
    db.commit()


def notify(db: Session, user_id: int, title: str, body: str = ""):
    db.add(Notification(user_id=user_id, title=title, body=body))
    db.commit()


def month_start() -> datetime:
    n = datetime.now(timezone.utc)
    return n.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def user_plan(db: Session, user: User) -> Plan:
    if user.plan_id:
        p = db.get(Plan, user.plan_id)
        if p:
            return p
    return db.query(Plan).filter_by(code="free").first()


def usage_count(db: Session, user_id: int, kind: str) -> int:
    return db.query(func.count(UsageEvent.id)).filter(
        UsageEvent.user_id == user_id, UsageEvent.kind == kind, UsageEvent.status == "ok",
        UsageEvent.created_at >= month_start()).scalar() or 0


def storage_used(db: Session, user_id: int) -> int:
    return db.query(func.coalesce(func.sum(FileRec.size), 0)).filter(FileRec.user_id == user_id).scalar() or 0


def usage_summary(db: Session, user: User) -> dict:
    p = user_plan(db, user)
    return {
        "plan": {"code": p.code, "name": p.name},
        "messages": {"used": usage_count(db, user.id, "chat"), "limit": p.monthly_messages},
        "images": {"used": usage_count(db, user.id, "image"), "limit": p.monthly_images},
        "storage": {"used_bytes": storage_used(db, user.id), "limit_bytes": p.storage_mb * 1024 * 1024},
    }


def send_email(db: Session, to: str, subject: str, body: str):
    """Send via SMTP if configured; otherwise queue in the outbox so an admin can see it. Never pretends it was delivered."""
    row = Outbox(to_email=to, subject=subject, body=body, status="queued")
    db.add(row)
    db.commit()
    if settings.smtp_host:
        try:
            msg = EmailMessage()
            msg["From"], msg["To"], msg["Subject"] = settings.smtp_from, to, subject
            msg.set_content(body)
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as s:
                s.starttls()
                if settings.smtp_user:
                    s.login(settings.smtp_user, settings.smtp_password)
                s.send_message(msg)
            row.status = "sent"
        except Exception as e:  # noqa
            row.status = "failed"
            row.body += f"\n\n[send error: {e}]"
        db.commit()
    return row


def money(cents: int, cur: str) -> str:
    return f"{cents / 100:.2f} {cur}"
