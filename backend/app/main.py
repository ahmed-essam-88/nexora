import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import worker
from .config import settings
from .db import SessionLocal, engine, Base
from .models import ApiLog
from .routers import admin, auth, billing, chat, files, library
from .seed import seed


def init_db():
    """Apply Alembic migrations when available, otherwise create tables. Then seed."""
    try:
        from alembic import command
        from alembic.config import Config
        cfg = Config(str(Path(__file__).resolve().parent.parent / "alembic.ini"))
        cfg.set_main_option("script_location", str(Path(__file__).resolve().parent.parent / "migrations"))
        command.upgrade(cfg, "head")
    except Exception:  # noqa
        Base.metadata.create_all(engine)
    db = SessionLocal()
    try:
        seed(db)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app):
    init_db()
    if settings.run_worker:
        worker.start()
    yield


app = FastAPI(title="NEXORA API", version="1.0.0", lifespan=lifespan,
              description="NEXORA AI workspace API. Cookie session auth; mutating requests need the X-Nexora-CSRF header.")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

CSRF_EXEMPT = ("/api/billing/webhook/",)


@app.middleware("http")
async def guard(request: Request, call_next):
    t = time.time()
    path = request.url.path
    if request.method not in ("GET", "HEAD", "OPTIONS") and path.startswith("/api/") and not path.startswith(CSRF_EXEMPT):
        if request.headers.get("x-nexora-csrf") != "1":  # cross-site forms cannot set custom headers
            return JSONResponse({"detail": "Missing CSRF header"}, status_code=403)
    try:
        resp = await call_next(request)
        status = resp.status_code
    except Exception:  # noqa
        status = 500
        resp = JSONResponse({"detail": "Internal server error"}, status_code=500)
    if path.startswith("/api/") and path != "/api/health":
        db = SessionLocal()
        try:
            db.add(ApiLog(method=request.method, path=path[:300], status=status, latency_ms=int((time.time() - t) * 1000),
                          user_id=getattr(request.state, "user_id", None)))
            db.commit()
        except Exception:  # noqa
            pass
        finally:
            db.close()
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "same-origin"
    return resp


for r in (auth.router, chat.router, files.router, library.router, billing.router, admin.router):
    app.include_router(r)
