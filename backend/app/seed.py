"""Idempotent seed: plans, default AI provider, optional admin. Run: python -m app.seed"""
from .config import settings
from .db import SessionLocal
from .models import AIProvider, Plan, User
from .security import hash_password

PLANS = [
    dict(code="free", name="Free", price_cents=0, monthly_messages=100, monthly_images=5, storage_mb=100, max_upload_mb=10, description="Everything you need to try NEXORA."),
    dict(code="pro", name="Pro", price_cents=900, monthly_messages=2000, monthly_images=100, storage_mb=2048, max_upload_mb=50, description="For power users. Premium role."),
    dict(code="business", name="Business", price_cents=2900, monthly_messages=10000, monthly_images=500, storage_mb=10240, max_upload_mb=200, description="High limits for teams."),
]


def seed(db):
    for p in PLANS:
        if not db.query(Plan).filter_by(code=p["code"]).first():
            db.add(Plan(**p))
    if not db.query(AIProvider).first():
        db.add(AIProvider(name="Local Ollama", kind="ollama", base_url=settings.ollama_url, default_model=settings.default_model, is_default=True))
    db.commit()
    if settings.admin_email and settings.admin_password:
        if not db.query(User).filter_by(email=settings.admin_email.lower()).first():
            free = db.query(Plan).filter_by(code="free").first()
            db.add(User(email=settings.admin_email.lower(), name="Administrator", password_hash=hash_password(settings.admin_password),
                        role="admin", email_verified=True, plan_id=free.id))
            db.commit()


if __name__ == "__main__":
    s = SessionLocal()
    seed(s)
    print("Seed complete")
