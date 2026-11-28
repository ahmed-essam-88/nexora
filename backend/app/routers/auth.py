from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import EmailToken, Plan, User, UserSession, now
from ..schemas import (EmailIn, LoginIn, PasswordChangeIn, ProfileIn, RegisterIn, ResetIn, TokenIn)
from ..security import (create_session, current_session, current_user, hash_password, new_token, sha, throttle_check,
                        throttle_clear, throttle_fail, verify_password)
from ..services import audit, get_setting, notify, send_email, usage_summary
import json

router = APIRouter(prefix="/api/auth", tags=["auth"])


def user_out(db, u: User) -> dict:
    return {"id": u.id, "email": u.email, "name": u.name, "role": u.role, "email_verified": u.email_verified,
            "bio": u.bio, "preferences": json.loads(u.preferences or "{}"), "created_at": u.created_at,
            "usage": usage_summary(db, u)}


def _issue(db, u: User, kind: str, hours: int):
    tok = new_token()
    db.add(EmailToken(user_id=u.id, kind=kind, token_hash=sha(tok), expires_at=now() + timedelta(hours=hours)))
    db.commit()
    return tok


def _set_cookie(resp: Response, token: str):
    resp.set_cookie(settings.cookie_name, token, httponly=True, samesite="lax", secure=settings.cookie_secure,
                    max_age=settings.session_days * 86400, path="/")


@router.post("/register")
def register(data: RegisterIn, request: Request, response: Response, db: Session = Depends(get_db)):
    if get_setting(db, "registration_open") != "true":
        raise HTTPException(403, "Registration is closed")
    email = data.email.lower()
    if db.query(User).filter_by(email=email).first():
        raise HTTPException(409, "An account with this email already exists")
    free = db.query(Plan).filter_by(code="free").first()
    import os
    admin_emails = {e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()}
    u = User(role="admin" if email in admin_emails and not db.query(User).filter_by(role="admin", email=email).first() else "user", email=email, name=data.name or email.split("@")[0], password_hash=hash_password(data.password),
             plan_id=free.id if free else None)
    db.add(u)
    db.commit()
    tok = _issue(db, u, "verify", 48)
    send_email(db, u.email, "Verify your NEXORA email", f"Open this link to verify: {settings.app_url}/verify-email?token={tok}")
    notify(db, u.id, "Welcome to NEXORA", "Your account is ready.")
    required = get_setting(db, "email_verification_required") == "true"
    if required:
        return {"ok": True, "verification_required": True, "message": "Check your email to verify your account, then sign in."}
    _set_cookie(response, create_session(db, u, request))
    return {"ok": True, "verification_required": False, "user": user_out(db, u)}


@router.post("/login")
def login(data: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    key = f"{data.email.lower()}|{request.client.host if request.client else ''}"
    throttle_check(key)
    u = db.query(User).filter_by(email=data.email.lower()).first()
    if not u or not verify_password(data.password, u.password_hash):
        throttle_fail(key)
        raise HTTPException(401, "Wrong email or password")
    if not u.is_active:
        raise HTTPException(403, "This account is disabled")
    if get_setting(db, "email_verification_required") == "true" and not u.email_verified and u.role != "admin":
        raise HTTPException(403, "Please verify your email first")
    throttle_clear(key)
    _set_cookie(response, create_session(db, u, request))
    return {"ok": True, "user": user_out(db, u)}


@router.post("/logout")
def logout(response: Response, s: UserSession = Depends(current_session), db: Session = Depends(get_db)):
    db.delete(s)
    db.commit()
    response.delete_cookie(settings.cookie_name, path="/")
    return {"ok": True}


@router.get("/me")
def me(u: User = Depends(current_user), db: Session = Depends(get_db)):
    return user_out(db, u)


@router.patch("/me")
def update_me(data: ProfileIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    if data.name is not None:
        u.name = data.name
    if data.bio is not None:
        u.bio = data.bio
    if data.preferences is not None:
        u.preferences = json.dumps(data.preferences)[:5000]
    db.commit()
    return user_out(db, u)


@router.post("/change-password")
def change_password(data: PasswordChangeIn, s: UserSession = Depends(current_session), u: User = Depends(current_user),
                    db: Session = Depends(get_db)):
    if not verify_password(data.current_password, u.password_hash):
        raise HTTPException(400, "Current password is wrong")
    u.password_hash = hash_password(data.new_password)
    db.query(UserSession).filter(UserSession.user_id == u.id, UserSession.id != s.id).delete()  # sign out other devices
    db.commit()
    return {"ok": True}


@router.post("/verify-email")
def verify_email(data: TokenIn, db: Session = Depends(get_db)):
    t = db.query(EmailToken).filter_by(token_hash=sha(data.token), kind="verify", used=False).first()
    if not t or t.expires_at.replace(tzinfo=t.expires_at.tzinfo or __import__("datetime").timezone.utc) < now():
        raise HTTPException(400, "This link is invalid or expired")
    t.used = True
    db.get(User, t.user_id).email_verified = True
    db.commit()
    return {"ok": True}


@router.post("/resend-verification")
def resend(u: User = Depends(current_user), db: Session = Depends(get_db)):
    if u.email_verified:
        return {"ok": True}
    tok = _issue(db, u, "verify", 48)
    send_email(db, u.email, "Verify your NEXORA email", f"Open this link to verify: {settings.app_url}/verify-email?token={tok}")
    return {"ok": True}


@router.post("/forgot-password")
def forgot(data: EmailIn, db: Session = Depends(get_db)):
    u = db.query(User).filter_by(email=data.email.lower()).first()
    if u and u.is_active:
        tok = _issue(db, u, "reset", 1)
        send_email(db, u.email, "Reset your NEXORA password", f"Open this link to choose a new password (valid 1 hour): {settings.app_url}/reset-password?token={tok}")
    return {"ok": True, "message": "If that email exists, a reset link was sent (or queued for the administrator if SMTP is not configured)."}


@router.post("/reset-password")
def reset(data: ResetIn, db: Session = Depends(get_db)):
    t = db.query(EmailToken).filter_by(token_hash=sha(data.token), kind="reset", used=False).first()
    from datetime import timezone
    if not t or t.expires_at.replace(tzinfo=t.expires_at.tzinfo or timezone.utc) < now():
        raise HTTPException(400, "This link is invalid or expired")
    u = db.get(User, t.user_id)
    u.password_hash = hash_password(data.password)
    t.used = True
    db.query(UserSession).filter_by(user_id=u.id).delete()
    db.commit()
    audit(db, u.id, "password_reset")
    return {"ok": True}


@router.get("/sessions")
def sessions(s: UserSession = Depends(current_session), u: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(UserSession).filter_by(user_id=u.id).order_by(UserSession.id.desc()).all()
    return [{"id": r.id, "user_agent": r.user_agent, "ip": r.ip, "created_at": r.created_at, "current": r.id == s.id} for r in rows]


@router.delete("/sessions/{sid}")
def revoke(sid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    db.query(UserSession).filter_by(id=sid, user_id=u.id).delete()
    db.commit()
    return {"ok": True}
