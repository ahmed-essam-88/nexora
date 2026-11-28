import hashlib
import secrets
from datetime import timedelta

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, InvalidHashError
from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from .config import settings
from .db import get_db
from .models import User, UserSession, now

_ph = PasswordHasher()  # Argon2id by default


def hash_password(pw: str) -> str:
    return _ph.hash(pw)


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return _ph.verify(hashed, pw)
    except (VerifyMismatchError, InvalidHashError):
        return False


def sha(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def new_token() -> str:
    return secrets.token_urlsafe(32)


def create_session(db: Session, user: User, request: Request) -> str:
    token = new_token()
    db.add(UserSession(user_id=user.id, token_hash=sha(token), user_agent=(request.headers.get("user-agent") or "")[:300],
                       ip=(request.client.host if request.client else ""),
                       expires_at=now() + timedelta(days=settings.session_days)))
    db.commit()
    return token


def _aware(dt):
    from datetime import timezone
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def current_session(request: Request, db: Session = Depends(get_db)) -> UserSession:
    token = request.cookies.get(settings.cookie_name)
    if not token:
        raise HTTPException(401, "Not signed in")
    s = db.query(UserSession).filter_by(token_hash=sha(token)).first()
    if not s or _aware(s.expires_at) < now():
        raise HTTPException(401, "Session expired")
    return s


def current_user(request: Request, s: UserSession = Depends(current_session), db: Session = Depends(get_db)) -> User:
    u = db.get(User, s.user_id)
    if not u or not u.is_active:
        raise HTTPException(401, "Account disabled")
    request.state.user_id = u.id
    return u


def require_admin(u: User = Depends(current_user)) -> User:
    if u.role != "admin":
        raise HTTPException(403, "Administrator access required")
    return u


# Simple in-memory login throttle (per email+ip). Good enough for a single process; use a reverse proxy limiter at scale.
_fails: dict = {}


def throttle_check(key: str, limit: int = 8, window: int = 600):
    import time
    t = time.time()
    arr = [x for x in _fails.get(key, []) if t - x < window]
    _fails[key] = arr
    if len(arr) >= limit:
        raise HTTPException(429, "Too many attempts. Try again in a few minutes.")


def throttle_fail(key: str):
    import time
    _fails.setdefault(key, []).append(time.time())


def throttle_clear(key: str):
    _fails.pop(key, None)
