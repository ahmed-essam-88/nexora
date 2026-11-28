import json
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from .. import ai
from ..config import settings
from ..db import get_db
from ..filetools import ALLOWED, extract_text, kind_of, suggest_charts, top_chunks
from ..models import FileRec, Job, Project, UsageEvent, User
from ..schemas import AskIn, ImageIn
from ..security import current_user
from ..services import storage_used, usage_count, user_plan

router = APIRouter(prefix="/api", tags=["files"])


def file_out(f: FileRec):
    return {"id": f.id, "filename": f.filename, "kind": f.kind, "size": f.size, "project_id": f.project_id,
            "summary": f.summary, "has_text": bool(f.text_content), "created_at": f.created_at}


def own_file(db, u, fid) -> FileRec:
    f = db.get(FileRec, fid)
    if not f or f.user_id != u.id:
        raise HTTPException(404, "File not found")
    return f


@router.post("/files")
async def upload(file: UploadFile = File(...), project_id: int | None = Form(None), u: User = Depends(current_user),
                 db: Session = Depends(get_db)):
    kind = kind_of(file.filename or "")
    if not kind:
        raise HTTPException(400, f"Unsupported file type. Allowed: {', '.join(sorted(ALLOWED))}")
    plan = user_plan(db, u)
    data = await file.read()
    if len(data) > plan.max_upload_mb * 1024 * 1024:
        raise HTTPException(413, f"File is larger than the {plan.max_upload_mb} MB limit of the {plan.name} plan")
    if storage_used(db, u.id) + len(data) > plan.storage_mb * 1024 * 1024:
        raise HTTPException(402, "Storage limit reached for your plan")
    if project_id and not db.query(Project).filter_by(id=project_id, user_id=u.id).first():
        raise HTTPException(404, "Project not found")
    d = settings.storage_dir / str(u.id)
    d.mkdir(parents=True, exist_ok=True)
    safe = Path(file.filename).name.replace("/", "_")
    path = d / f"{uuid.uuid4().hex}{Path(safe).suffix.lower()}"
    path.write_bytes(data)
    try:
        text = extract_text(str(path), kind)
    except Exception as e:  # noqa
        path.unlink(missing_ok=True)
        raise HTTPException(422, f"Could not read this file: {type(e).__name__}. It may be corrupt or password protected.")
    f = FileRec(user_id=u.id, project_id=project_id, filename=safe, kind=kind, size=len(data), path=str(path), text_content=text)
    db.add(f)
    db.commit()
    return file_out(f)


@router.get("/files")
def list_files(project_id: int | None = None, u: User = Depends(current_user), db: Session = Depends(get_db)):
    q = db.query(FileRec).filter_by(user_id=u.id)
    if project_id is not None:
        q = q.filter_by(project_id=project_id)
    return [file_out(f) for f in q.order_by(FileRec.id.desc()).all()]


@router.get("/files/{fid}")
def get_file(fid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    f = own_file(db, u, fid)
    return {**file_out(f), "preview": f.text_content[:3000]}


@router.get("/files/{fid}/download")
def download(fid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    f = own_file(db, u, fid)
    return FileResponse(f.path, filename=f.filename)


@router.delete("/files/{fid}")
def delete_file(fid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    f = own_file(db, u, fid)
    Path(f.path).unlink(missing_ok=True)
    db.delete(f)
    db.commit()
    return {"ok": True}


@router.post("/files/{fid}/summarize")
def summarize(fid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    """Summaries can be slow on CPU, so they run as a background job."""
    own_file(db, u, fid)
    j = Job(kind="summarize", user_id=u.id, payload=json.dumps({"file_id": fid}))
    db.add(j)
    db.commit()
    if not settings.run_worker:  # no background worker (serverless): run the job inside this request
        from .. import worker
        worker.process_one()
        db.refresh(j)
    return {"job_id": j.id, "status": j.status}


@router.get("/jobs/{jid}")
def job(jid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    j = db.get(Job, jid)
    if not j or j.user_id != u.id:
        raise HTTPException(404, "Job not found")
    return {"id": j.id, "kind": j.kind, "status": j.status, "result": j.result, "error": j.error}


@router.post("/files/{fid}/ask")
def ask(fid: int, data: AskIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    f = own_file(db, u, fid)
    p = user_plan(db, u)
    if usage_count(db, u.id, "chat") >= p.monthly_messages:
        raise HTTPException(402, "Monthly message limit reached")
    chunks = top_chunks(f.text_content, data.question)
    ctx = "\n...\n".join(chunks)[: settings.max_context_chars]
    sys = ai.MODES["data" if f.kind in ("csv", "xlsx") else "research"] + \
        " Answer ONLY from the document excerpts. If the answer is not in them, say you cannot find it."
    try:
        r = ai.chat(ai.get_provider(db), "", [{"role": "system", "content": sys},
                                             {"role": "user", "content": f"Document excerpts:\n{ctx}\n\nQuestion: {data.question}"}])
    except ai.AIUnavailable as e:
        db.add(UsageEvent(user_id=u.id, kind="analysis", status="error", error=str(e)[:500]))
        db.commit()
        raise HTTPException(503, str(e))
    db.add(UsageEvent(user_id=u.id, kind="chat", model=r["model"], tokens_in=r["tokens_in"], tokens_out=r["tokens_out"], latency_ms=r["ms"]))
    db.commit()
    return {"answer": r["text"], "sources": chunks, "model": r["model"]}


@router.get("/files/{fid}/charts")
def charts(fid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    f = own_file(db, u, fid)
    if f.kind not in ("csv", "xlsx"):
        raise HTTPException(400, "Charts are available for CSV and XLSX files")
    return {"charts": suggest_charts(f.path, f.kind), "note": "Computed directly from your data, no AI involved."}


@router.get("/files/{fid}/analysis")
def analysis(fid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    f = own_file(db, u, fid)
    if f.kind not in ("csv", "xlsx"):
        raise HTTPException(400, "Analysis is available for CSV and XLSX files")
    from ..filetools import _df, profile
    return profile(_df(f.path, f.kind))


@router.post("/images")
def make_image(data: ImageIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    p = user_plan(db, u)
    if usage_count(db, u.id, "image") >= p.monthly_images:
        raise HTTPException(402, f"Monthly image limit reached ({p.monthly_images})")
    try:
        png = ai.generate_image(data.prompt)
    except ai.AIUnavailable as e:
        db.add(UsageEvent(user_id=u.id, kind="image", status="error", error=str(e)[:500]))
        db.commit()
        raise HTTPException(503, str(e))
    d = settings.storage_dir / str(u.id)
    d.mkdir(parents=True, exist_ok=True)
    path = d / f"{uuid.uuid4().hex}.png"
    path.write_bytes(png)
    f = FileRec(user_id=u.id, filename="generated.png", kind="image", size=len(png), path=str(path), summary=data.prompt)
    db.add(f)
    db.add(UsageEvent(user_id=u.id, kind="image", model="stable-diffusion"))
    db.commit()
    return file_out(f)
