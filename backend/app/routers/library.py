from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import ai
from ..config import settings
from ..db import get_db
from ..models import (AIProvider, Conversation, FileRec, Notification, Plan, Project, Report, SavedPrompt, User, UsageEvent)
from ..schemas import ProjectIn, PromptIn, ReportIn
from ..security import current_user
from ..services import get_setting, usage_summary

router = APIRouter(prefix="/api", tags=["library"])


@router.get("/health")
def health(db: Session = Depends(get_db)):
    db.execute(__import__("sqlalchemy").text("select 1"))
    return {"ok": True, "name": get_setting(db, "site_name"), "maintenance": get_setting(db, "maintenance_mode") == "true"}


@router.get("/plans")
def plans(db: Session = Depends(get_db)):
    return [{"code": p.code, "name": p.name, "price_cents": p.price_cents, "currency": p.currency, "monthly_messages": p.monthly_messages,
             "monthly_images": p.monthly_images, "storage_mb": p.storage_mb, "max_upload_mb": p.max_upload_mb, "description": p.description}
            for p in db.query(Plan).filter_by(active=True).order_by(Plan.price_cents)]


@router.get("/modes")
def modes():
    return [{"id": k, "label": k.capitalize()} for k in ai.MODES]


@router.get("/ai/status")
def ai_status(u: User = Depends(current_user), db: Session = Depends(get_db)):
    try:
        p = ai.get_provider(db)
    except ai.AIUnavailable as e:
        return {"available": False, "message": str(e), "models": []}
    s = ai.status(p)
    s["image_generation"] = bool(settings.sd_webui_url)
    return s


@router.get("/dashboard")
def dashboard(u: User = Depends(current_user), db: Session = Depends(get_db)):
    since = datetime.now(timezone.utc) - timedelta(days=14)
    rows = (db.query(func.date(UsageEvent.created_at), func.count(UsageEvent.id))
            .filter(UsageEvent.user_id == u.id, UsageEvent.created_at >= since, UsageEvent.status == "ok")
            .group_by(func.date(UsageEvent.created_at)).all())
    convs = db.query(Conversation).filter_by(user_id=u.id).order_by(Conversation.updated_at.desc()).limit(5).all()
    projs = db.query(Project).filter_by(user_id=u.id).order_by(Project.id.desc()).limit(5).all()
    notes = db.query(Notification).filter_by(user_id=u.id).order_by(Notification.id.desc()).limit(5).all()
    return {"usage": usage_summary(db, u), "daily": [{"day": str(d), "count": c} for d, c in sorted(rows)],
            "recent_conversations": [{"id": c.id, "title": c.title, "mode": c.mode, "updated_at": c.updated_at} for c in convs],
            "recent_projects": [{"id": p.id, "name": p.name} for p in projs],
            "notifications": [{"id": n.id, "title": n.title, "body": n.body, "read": n.read, "created_at": n.created_at} for n in notes],
            "counts": {"conversations": db.query(Conversation).filter_by(user_id=u.id).count(),
                       "files": db.query(FileRec).filter_by(user_id=u.id).count(),
                       "projects": db.query(Project).filter_by(user_id=u.id).count()},
            "tools": [{"id": k, "label": k.capitalize()} for k in ai.MODES]}


# projects
@router.get("/projects")
def projects(u: User = Depends(current_user), db: Session = Depends(get_db)):
    out = []
    for p in db.query(Project).filter_by(user_id=u.id).order_by(Project.id.desc()):
        out.append({"id": p.id, "name": p.name, "description": p.description, "created_at": p.created_at,
                    "conversations": db.query(Conversation).filter_by(project_id=p.id).count(),
                    "files": db.query(FileRec).filter_by(project_id=p.id).count()})
    return out


@router.post("/projects")
def create_project(data: ProjectIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    p = Project(user_id=u.id, name=data.name, description=data.description)
    db.add(p)
    db.commit()
    return {"id": p.id, "name": p.name, "description": p.description}


@router.patch("/projects/{pid}")
def edit_project(pid: int, data: ProjectIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    p = db.query(Project).filter_by(id=pid, user_id=u.id).first()
    if not p:
        raise HTTPException(404, "Project not found")
    p.name, p.description = data.name, data.description
    db.commit()
    return {"id": p.id, "name": p.name, "description": p.description}


@router.delete("/projects/{pid}")
def delete_project(pid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    p = db.query(Project).filter_by(id=pid, user_id=u.id).first()
    if not p:
        raise HTTPException(404, "Project not found")
    db.delete(p)
    db.commit()
    return {"ok": True}


# prompts
def _p(x):
    return {"id": x.id, "title": x.title, "content": x.content, "mode": x.mode, "favorite": x.favorite}


@router.get("/prompts")
def prompts(u: User = Depends(current_user), db: Session = Depends(get_db)):
    return [_p(x) for x in db.query(SavedPrompt).filter_by(user_id=u.id).order_by(SavedPrompt.favorite.desc(), SavedPrompt.id.desc())]


@router.post("/prompts")
def add_prompt(data: PromptIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    x = SavedPrompt(user_id=u.id, **data.model_dump())
    db.add(x)
    db.commit()
    return _p(x)


@router.patch("/prompts/{pid}")
def edit_prompt(pid: int, data: PromptIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    x = db.query(SavedPrompt).filter_by(id=pid, user_id=u.id).first()
    if not x:
        raise HTTPException(404, "Prompt not found")
    for k, v in data.model_dump().items():
        setattr(x, k, v)
    db.commit()
    return _p(x)


@router.delete("/prompts/{pid}")
def del_prompt(pid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    db.query(SavedPrompt).filter_by(id=pid, user_id=u.id).delete()
    db.commit()
    return {"ok": True}


# notifications
@router.get("/notifications")
def notifications(u: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(Notification).filter_by(user_id=u.id).order_by(Notification.id.desc()).limit(100).all()
    return {"unread": sum(1 for n in rows if not n.read),
            "items": [{"id": n.id, "title": n.title, "body": n.body, "read": n.read, "created_at": n.created_at} for n in rows]}


@router.post("/notifications/read")
def mark_read(u: User = Depends(current_user), db: Session = Depends(get_db)):
    db.query(Notification).filter_by(user_id=u.id, read=False).update({"read": True})
    db.commit()
    return {"ok": True}


# reports & complaints
@router.post("/reports")
def report(data: ReportIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    r = Report(user_id=u.id, **data.model_dump())
    db.add(r)
    db.commit()
    return {"id": r.id, "status": r.status}
