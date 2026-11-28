"""Settings read from environment variables (see .env.example). No secrets in code."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).lower() in ("1", "true", "yes", "on")


def _normalize_db(url: str) -> str:
    """Accept postgres://, postgresql:// or postgresql+driver:// and always use psycopg2."""
    import re
    return re.sub(r"^postgres(ql)?(\+\w+)?://", "postgresql+psycopg2://", url)


class Settings:
    database_url: str = _normalize_db(os.getenv("DATABASE_URL") or f"sqlite:///{BASE_DIR / 'data' / 'nexora.db'}")
    storage_dir: Path = Path(os.getenv("STORAGE_DIR", str(BASE_DIR / "data" / "uploads")))
    ollama_url: str = os.getenv("OLLAMA_URL", "http://localhost:11434")
    default_model: str = os.getenv("DEFAULT_MODEL", "qwen2.5:1.5b")
    sd_webui_url: str = os.getenv("SD_WEBUI_URL", "")  # AUTOMATIC1111 compatible, optional, local
    cookie_secure: bool = _bool("COOKIE_SECURE", False)
    cookie_name: str = "nexora_session"
    session_days: int = int(os.getenv("SESSION_DAYS", "14"))
    cors_origins: list = [o for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o]
    smtp_host: str = os.getenv("SMTP_HOST", "")
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_user: str = os.getenv("SMTP_USER", "")
    smtp_password: str = os.getenv("SMTP_PASSWORD", "")
    smtp_from: str = os.getenv("SMTP_FROM", "nexora@localhost")
    app_url: str = os.getenv("APP_URL", "http://localhost:3000")
    admin_email: str = os.getenv("ADMIN_EMAIL", "")
    admin_password: str = os.getenv("ADMIN_PASSWORD", "")
    max_context_chars: int = int(os.getenv("MAX_CONTEXT_CHARS", "12000"))
    run_worker: bool = _bool("RUN_WORKER", True)


settings = Settings()
try:
    settings.storage_dir.mkdir(parents=True, exist_ok=True)
except OSError:  # read-only filesystem (serverless): fall back to the temp dir
    import tempfile
    settings.storage_dir = Path(tempfile.gettempdir()) / "nexora-uploads"
    settings.storage_dir.mkdir(parents=True, exist_ok=True)
