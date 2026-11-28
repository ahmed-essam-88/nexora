import io
import json
import re
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response, StreamingResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .. import ai
from ..config import settings
from ..db import SessionLocal, get_db
from ..models import (Conversation, FileRec, Message, Share, ShareComment, UsageEvent, User, now)
from ..schemas import CommentIn, ConvIn, ConvPatch, MessageIn, ShareIn
from ..security import current_user
from ..services import notify, usage_summary, user_plan, usage_count
from ..filetools import top_chunks

router = APIRouter(prefix="/api", tags=["chat"])


def conv_out(c: Conversation, with_messages=False):
    d = {"id": c.id, "title": c.title, "mode": c.mode, "model": c.model, "favorite": c.favorite,
         "project_id": c.project_id, "created_at": c.created_at, "updated_at": c.updated_at}
    if with_messages:
        d["messages"] = [{"id": m.id, "role": m.role, "content": m.content, "model": m.model, "created_at": m.created_at} for m in c.messages]
    return d


def own_conv(db, user, cid) -> Conversation:
    c = db.get(Conversation, cid)
    if not c or c.user_id != user.id:
        raise HTTPException(404, "Conversation not found")
    return c


@router.get("/conversations")
def list_conversations(favorite: bool | None = None, project_id: int | None = None, limit: int = 100,
                       u: User = Depends(current_user), db: Session = Depends(get_db)):
    q = db.query(Conversation).filter_by(user_id=u.id)
    if favorite is not None:
        q = q.filter_by(favorite=favorite)
    if project_id is not None:
        q = q.filter_by(project_id=project_id)
    return [conv_out(c) for c in q.order_by(Conversation.updated_at.desc()).limit(min(limit, 500)).all()]


@router.post("/conversations")
def create_conversation(data: ConvIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    if data.mode not in ai.MODES:
        raise HTTPException(400, f"Unknown mode. Use one of: {', '.join(ai.MODES)}")
    from ..models import Project
    if data.project_id and not db.query(Project).filter_by(id=data.project_id, user_id=u.id).first():
        raise HTTPException(404, "Project not found")
    c = Conversation(user_id=u.id, title=data.title or "New conversation", mode=data.mode, model=data.model, project_id=data.project_id)
    db.add(c)
    db.commit()
    return conv_out(c, True)


@router.get("/conversations/{cid}")
def get_conversation(cid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    return conv_out(own_conv(db, u, cid), True)


@router.patch("/conversations/{cid}")
def patch_conversation(cid: int, data: ConvPatch, u: User = Depends(current_user), db: Session = Depends(get_db)):
    c = own_conv(db, u, cid)
    if data.mode is not None:
        if data.mode not in ai.MODES:
            raise HTTPException(400, "Unknown mode")
        c.mode = data.mode
    for f in ("title", "model", "favorite", "project_id"):
        v = getattr(data, f)
        if v is not None:
            setattr(c, f, v)
    db.commit()
    return conv_out(c)


@router.delete("/conversations/{cid}")
def delete_conversation(cid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(own_conv(db, u, cid))
    db.commit()
    return {"ok": True}


def _check_limit(db, u):
    p = user_plan(db, u)
    used = usage_count(db, u.id, "chat")
    if used >= p.monthly_messages:
        raise HTTPException(402, f"Monthly message limit reached ({p.monthly_messages} on the {p.name} plan). Upgrade on the Billing page.")


def build_context(db, u, c: Conversation, data: MessageIn):
    system = ai.MODES.get(c.mode, ai.MODES["general"])
    ctx = ""
    for fid in data.file_ids[:5]:
        f = db.get(FileRec, fid)
        if not f or f.user_id != u.id:
            raise HTTPException(404, f"File {fid} not found")
        chunks = top_chunks(f.text_content, data.content) if f.text_content else []
        ctx += f"\n--- Excerpts from file '{f.filename}' ---\n" + "\n...\n".join(chunks)[: settings.max_context_chars // 2]
    if ctx:
        system += "\n\nAnswer using ONLY the file excerpts below when the question concerns the files. If the answer is not in them, say so." + ctx
    history = [{"role": m.role, "content": m.content} for m in c.messages[-20:] if m.role in ("user", "assistant")]
    return [{"role": "system", "content": system}] + history + [{"role": "user", "content": data.content}]


def _record(db, u, c, data, text, meta, status="ok", error=""):
    if status == "ok":
        db.add(Message(conversation_id=c.id, role="user", content=data.content))
        db.add(Message(conversation_id=c.id, role="assistant", content=text, model=meta.get("model", ""),
                       tokens_in=meta.get("tokens_in", 0), tokens_out=meta.get("tokens_out", 0)))
        if c.title == "New conversation":
            c.title = re.sub(r"\s+", " ", data.content).strip()[:60]
        c.updated_at = now()
    db.add(UsageEvent(user_id=u.id, kind="chat", model=meta.get("model", ""), tokens_in=meta.get("tokens_in", 0),
                      tokens_out=meta.get("tokens_out", 0), status=status, error=error[:500], latency_ms=meta.get("ms", 0)))
    db.commit()


@router.post("/conversations/{cid}/messages")
def send_message(cid: int, data: MessageIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    c = own_conv(db, u, cid)
    _check_limit(db, u)
    msgs = build_context(db, u, c, data)
    try:
        r = ai.chat(ai.get_provider(db), c.model, msgs)
    except ai.AIUnavailable as e:
        db.add(UsageEvent(user_id=u.id, kind="chat", status="error", error=str(e)[:500]))
        db.commit()
        raise HTTPException(503, str(e))
    _record(db, u, c, data, r["text"], r)
    db.refresh(c)
    return {"conversation": conv_out(c, True), "usage": usage_summary(db, u)}


@router.post("/conversations/{cid}/stream")
def stream_message(cid: int, data: MessageIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    c = own_conv(db, u, cid)
    _check_limit(db, u)
    msgs = build_context(db, u, c, data)
    try:
        p = ai.get_provider(db)
    except ai.AIUnavailable as e:
        raise HTTPException(503, str(e))
    uid, model, mode_id = u.id, c.model, c.id

    def gen():
        text, meta = "", {}
        s = SessionLocal()
        try:
            for ev in ai.chat_stream(p, model, msgs):
                if "delta" in ev:
                    text += ev["delta"]
                    yield json.dumps(ev) + "\n"
                else:
                    meta = ev
            cc = s.get(Conversation, mode_id)
            uu = s.get(User, uid)
            _record(s, uu, cc, data, text, meta)
            yield json.dumps({"done": True, "title": cc.title}) + "\n"
        except ai.AIUnavailable as e:
            s.add(UsageEvent(user_id=uid, kind="chat", status="error", error=str(e)[:500]))
            s.commit()
            yield json.dumps({"error": str(e)}) + "\n"
        finally:
            s.close()

    return StreamingResponse(gen(), media_type="application/x-ndjson")


@router.get("/search")
def search(q: str, u: User = Depends(current_user), db: Session = Depends(get_db)):
    q = q.strip()
    if len(q) < 2:
        return {"results": []}
    like = f"%{q.replace('%', '').replace('_', '')}%"
    out = []
    for c in db.query(Conversation).filter(Conversation.user_id == u.id, Conversation.title.ilike(like)).limit(20):
        out.append({"conversation_id": c.id, "title": c.title, "snippet": c.title, "kind": "title"})
    rows = (db.query(Message, Conversation).join(Conversation, Conversation.id == Message.conversation_id)
            .filter(Conversation.user_id == u.id, Message.content.ilike(like)).order_by(Message.id.desc()).limit(40).all())
    for m, c in rows:
        i = m.content.lower().find(q.lower())
        out.append({"conversation_id": c.id, "title": c.title, "kind": "message", "role": m.role,
                    "snippet": m.content[max(0, i - 60): i + 120]})
    return {"results": out}


# ---------- export ----------
def _plain(c: Conversation):
    return [(m.role, m.content) for m in c.messages]


@router.get("/conversations/{cid}/export")
def export_conversation(cid: int, format: str = "md", u: User = Depends(current_user), db: Session = Depends(get_db)):
    c = own_conv(db, u, cid)
    rows = _plain(c)
    name = re.sub(r"[^\w\- ]", "", c.title)[:40].strip() or "conversation"
    if format == "json":
        return Response(json.dumps(conv_out(c, True), default=str, indent=2), media_type="application/json",
                        headers={"Content-Disposition": f'attachment; filename="{name}.json"'})
    if format in ("md", "txt"):
        body = f"# {c.title}\n\n" + "\n\n".join(f"**{r.upper()}**\n\n{t}" for r, t in rows) if format == "md" else \
            "\n\n".join(f"[{r}] {t}" for r, t in rows)
        return Response(body, media_type="text/plain; charset=utf-8", headers={"Content-Disposition": f'attachment; filename="{name}.{format}"'})
    if format == "docx":
        import docx
        d = docx.Document()
        d.add_heading(c.title, 1)
        for r, t in rows:
            d.add_heading(r.capitalize(), 3)
            d.add_paragraph(t)
        buf = io.BytesIO()
        d.save(buf)
        return Response(buf.getvalue(), media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                        headers={"Content-Disposition": f'attachment; filename="{name}.docx"'})
    if format == "pdf":
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
        from xml.sax.saxutils import escape
        buf = io.BytesIO()
        st = getSampleStyleSheet()
        story = [Paragraph(escape(c.title), st["Title"])]
        for r, t in rows:
            story.append(Paragraph(f"<b>{r.capitalize()}</b>", st["Heading4"]))
            for para in t.split("\n"):
                story.append(Paragraph(escape(para) or "&nbsp;", st["BodyText"]))
            story.append(Spacer(1, 8))
        SimpleDocTemplate(buf, pagesize=A4).build(story)
        return Response(buf.getvalue(), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{name}.pdf"'})
    raise HTTPException(400, "format must be md, txt, json, docx or pdf")


# ---------- sharing ----------
@router.post("/conversations/{cid}/share")
def create_share(cid: int, data: ShareIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    own_conv(db, u, cid)
    s = Share(conversation_id=cid, token=secrets.token_urlsafe(24), permission=data.permission,
              expires_at=(now() + timedelta(days=data.expires_in_days)) if data.expires_in_days else None)
    db.add(s)
    db.commit()
    return {"id": s.id, "token": s.token, "url": f"{settings.app_url}/shared/{s.token}", "permission": s.permission, "expires_at": s.expires_at}


@router.get("/conversations/{cid}/shares")
def list_shares(cid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    own_conv(db, u, cid)
    return [{"id": s.id, "token": s.token, "permission": s.permission, "revoked": s.revoked, "expires_at": s.expires_at}
            for s in db.query(Share).filter_by(conversation_id=cid).all()]


@router.delete("/shares/{sid}")
def revoke_share(sid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    s = db.get(Share, sid)
    if not s or s.conversation_id not in [c.id for c in db.query(Conversation.id).filter_by(user_id=u.id)]:
        raise HTTPException(404, "Share not found")
    s.revoked = True
    db.commit()
    return {"ok": True}


def _valid_share(db, token) -> Share:
    s = db.query(Share).filter_by(token=token).first()
    if not s or s.revoked:
        raise HTTPException(404, "This shared link is not available")
    if s.expires_at and s.expires_at.replace(tzinfo=s.expires_at.tzinfo or timezone.utc) < now():
        raise HTTPException(410, "This shared link has expired")
    return s


@router.get("/shared/{token}")
def view_shared(token: str, db: Session = Depends(get_db)):
    s = _valid_share(db, token)
    c = db.get(Conversation, s.conversation_id)
    comments = db.query(ShareComment).filter_by(share_id=s.id).order_by(ShareComment.id).all()
    return {"title": c.title, "permission": s.permission,
            "messages": [{"role": m.role, "content": m.content, "created_at": m.created_at} for m in c.messages],
            "comments": [{"author": x.author, "body": x.body, "created_at": x.created_at} for x in comments]}


@router.post("/shared/{token}/comments")
def comment_shared(token: str, data: CommentIn, db: Session = Depends(get_db)):
    s = _valid_share(db, token)
    if s.permission != "comment":
        raise HTTPException(403, "Comments are not allowed on this link")
    db.add(ShareComment(share_id=s.id, author=data.author, body=data.body))
    db.commit()
    c = db.get(Conversation, s.conversation_id)
    notify(db, c.user_id, "New comment on a shared conversation", f"{data.author}: {data.body[:120]}")
    return {"ok": True}
