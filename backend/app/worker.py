"""Tiny DB-backed background worker (thread). Replaceable by Celery/RQ at scale; kept dependency free on purpose."""
import json
import threading
import time

from . import ai
from .db import SessionLocal
from .models import FileRec, Job, UsageEvent, now
from .services import notify

_stop = threading.Event()


def run_job(db, j: Job):
    payload = json.loads(j.payload or "{}")
    if j.kind == "summarize":
        f = db.get(FileRec, payload["file_id"])
        text = (f.text_content or "")[:9000]
        if not text.strip():
            raise ValueError("The file has no readable text")
        r = ai.complete(db, "You summarize documents faithfully. Use short bullet points. Do not add facts that are not in the text.",
                        f"Summarize this document ({f.filename}):\n\n{text}")
        f.summary = r["text"]
        j.result = r["text"]
        db.add(UsageEvent(user_id=j.user_id, kind="summary", model=r["model"], tokens_in=r["tokens_in"], tokens_out=r["tokens_out"], latency_ms=r["ms"]))
        notify(db, j.user_id, "Summary ready", f"Your summary of {f.filename} is ready.")
    else:
        raise ValueError(f"Unknown job kind {j.kind}")


def process_one() -> bool:
    db = SessionLocal()
    try:
        j = db.query(Job).filter_by(status="queued").order_by(Job.id).first()
        if not j:
            return False
        j.status = "running"
        db.commit()
        try:
            run_job(db, j)
            j.status = "done"
        except Exception as e:  # noqa
            j.status, j.error = "failed", str(e)[:500]
            db.add(UsageEvent(user_id=j.user_id, kind="summary", status="error", error=str(e)[:500]))
        j.finished_at = now()
        db.commit()
        return True
    finally:
        db.close()


def loop():
    while not _stop.is_set():
        try:
            if not process_one():
                _stop.wait(2)
        except Exception:  # noqa
            _stop.wait(5)


def start():
    t = threading.Thread(target=loop, daemon=True, name="nexora-worker")
    t.start()
    return t
