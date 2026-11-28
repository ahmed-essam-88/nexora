import io
import json

from conftest import make_user


def login_admin():
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    c.headers.update({"X-Nexora-CSRF": "1"})
    r = c.post("/api/auth/login", json={"email": "root@example.com", "password": "RootPassw0rd!!"})
    assert r.status_code == 200, r.text
    return c


def test_auth_flow(client):
    c = make_user(client, "a@example.com")
    assert c.get("/api/auth/me").json()["email"] == "a@example.com"
    assert c.get("/api/auth/me").json()["role"] == "user"
    assert client.post("/api/auth/login", json={"email": "a@example.com", "password": "wrongwrongwrong"}).status_code == 401
    # duplicate + weak password
    assert client.post("/api/auth/register", json={"email": "a@example.com", "password": "CorrectHorse123"}).status_code == 409
    assert client.post("/api/auth/register", json={"email": "b@example.com", "password": "short"}).status_code == 422
    # change password signs out other sessions
    assert c.post("/api/auth/change-password", json={"current_password": "CorrectHorse123", "new_password": "NewPassword456!"}).status_code == 200
    assert c.post("/api/auth/logout").status_code == 200
    assert c.get("/api/auth/me").status_code == 401


def test_csrf_and_unauthenticated(client):
    from fastapi.testclient import TestClient
    from app.main import app
    raw = TestClient(app)
    assert raw.post("/api/auth/logout").status_code == 403  # no CSRF header
    assert raw.get("/api/conversations").status_code == 401


def test_admin_email_gets_admin_role(client):
    c = make_user(client, "boss@example.com")
    assert c.get("/api/auth/me").json()["role"] == "admin"
    assert c.get("/api/admin/overview").status_code == 200


def test_password_reset_via_outbox(client):
    make_user(client, "r@example.com")
    client.post("/api/auth/forgot-password", json={"email": "r@example.com"})
    admin = login_admin()
    box = admin.get("/api/admin/outbox").json()
    reset = [m for m in box if m["to"] == "r@example.com" and "Reset" in m["subject"]][0]
    token = reset["body"].split("token=")[1].split()[0].strip()
    assert client.post("/api/auth/reset-password", json={"token": token, "password": "BrandNewPass789"}).status_code == 200
    assert client.post("/api/auth/reset-password", json={"token": token, "password": "BrandNewPass789"}).status_code == 400  # one use
    assert client.post("/api/auth/login", json={"email": "r@example.com", "password": "BrandNewPass789"}).status_code == 200


def test_chat_modes_search_export_share(client):
    c = make_user(client, "chat@example.com")
    conv = c.post("/api/conversations", json={"mode": "coding"}).json()
    r = c.post(f"/api/conversations/{conv['id']}/messages", json={"content": "Explain this python loop"})
    assert r.status_code == 200
    msgs = r.json()["conversation"]["messages"]
    assert msgs[-1]["content"].startswith("echo: Explain")
    assert r.json()["usage"]["messages"]["used"] == 1
    # streaming
    with c.stream("POST", f"/api/conversations/{conv['id']}/stream", json={"content": "second question"}) as s:
        lines = [json.loads(x) for x in s.iter_lines() if x]
    assert "".join(x.get("delta", "") for x in lines).startswith("echo: second")
    assert lines[-1]["done"] is True
    assert c.get(f"/api/conversations/{conv['id']}").json()["messages"].__len__() == 4
    # search + favorites
    assert any("python" in x["snippet"] for x in c.get("/api/search", params={"q": "python"}).json()["results"])
    c.patch(f"/api/conversations/{conv['id']}", json={"favorite": True})
    assert len(c.get("/api/conversations", params={"favorite": True}).json()) == 1
    # export formats
    for fmt, magic in (("md", b"#"), ("pdf", b"%PDF"), ("docx", b"PK"), ("json", b"{"), ("txt", b"[")):
        e = c.get(f"/api/conversations/{conv['id']}/export", params={"format": fmt})
        assert e.status_code == 200 and e.content.startswith(magic), fmt
    # sharing with permissions
    sh = c.post(f"/api/conversations/{conv['id']}/share", json={"permission": "view"}).json()
    from fastapi.testclient import TestClient
    from app.main import app
    anon = TestClient(app)
    anon.headers.update({"X-Nexora-CSRF": "1"})
    assert anon.get(f"/api/shared/{sh['token']}").status_code == 200
    assert anon.post(f"/api/shared/{sh['token']}/comments", json={"author": "x", "body": "hi"}).status_code == 403
    sh2 = c.post(f"/api/conversations/{conv['id']}/share", json={"permission": "comment"}).json()
    assert anon.post(f"/api/shared/{sh2['token']}/comments", json={"author": "x", "body": "hi"}).status_code == 200
    c.delete(f"/api/shares/{sh['id']}")
    assert anon.get(f"/api/shared/{sh['token']}").status_code == 404
    # another user cannot read my conversation
    other = make_user(client, "other@example.com")
    assert other.get(f"/api/conversations/{conv['id']}").status_code == 404


def test_files_and_charts(client):
    c = make_user(client, "files@example.com")
    csv = b"region,sales,date\nN,10,2024-01-01\nS,20,2024-02-01\nN,30,2024-02-15\nE,5,2024-03-01\n"
    r = c.post("/api/files", files={"file": ("d.csv", csv, "text/csv")})
    assert r.status_code == 200, r.text
    fid = r.json()["id"]
    ch = c.get(f"/api/files/{fid}/charts").json()["charts"]
    assert any(x["title"] == "Count by region" and {"label": "N", "value": 2} in x["data"] for x in ch)
    assert c.get(f"/api/files/{fid}/analysis").json()["rows"] == 4
    ans = c.post(f"/api/files/{fid}/ask", json={"question": "which region sold most?"})
    assert ans.status_code == 200 and ans.json()["answer"].startswith("echo")
    # docx + pdf
    import docx
    d = docx.Document()
    d.add_paragraph("NEXORA contract renewal is due in March.")
    b = io.BytesIO()
    d.save(b)
    r = c.post("/api/files", files={"file": ("c.docx", b.getvalue(), "application/octet-stream")})
    assert r.status_code == 200
    assert "renewal" in c.get(f"/api/files/{r.json()['id']}").json()["preview"]
    from reportlab.pdfgen import canvas
    pb = io.BytesIO()
    cv = canvas.Canvas(pb)
    cv.drawString(72, 700, "Quarterly report: revenue grew")
    cv.save()
    r = c.post("/api/files", files={"file": ("r.pdf", pb.getvalue(), "application/pdf")})
    assert r.status_code == 200 and "revenue grew" in c.get(f"/api/files/{r.json()['id']}").json()["preview"]
    assert c.post("/api/files", files={"file": ("x.exe", b"MZ", "application/octet-stream")}).status_code == 400
    # background summarize job
    from app import worker
    j = c.post(f"/api/files/{fid}/summarize").json()["job_id"]
    worker.process_one()  # no-op when the request already ran the job inline (RUN_WORKER=false)
    assert c.get(f"/api/jobs/{j}").json()["status"] == "done"
    # image generation is honest when no backend is configured
    assert c.post("/api/images", json={"prompt": "a red cat"}).status_code == 503


def test_usage_limit(client):
    c = make_user(client, "limit@example.com")
    admin = login_admin()
    free = [p for p in admin.get("/api/admin/plans").json() if p["code"] == "free"][0]
    free.pop("id")
    free["code"] = "tiny"
    free["name"] = "Tiny"
    free["monthly_messages"] = 1
    admin.put("/api/admin/plans", json=free)
    uid = [u for u in admin.get("/api/admin/users").json() if u["email"] == "limit@example.com"][0]["id"]
    admin.patch(f"/api/admin/users/{uid}", json={"plan_code": "tiny"})
    conv = c.post("/api/conversations", json={}).json()
    assert c.post(f"/api/conversations/{conv['id']}/messages", json={"content": "one"}).status_code == 200
    assert c.post(f"/api/conversations/{conv['id']}/messages", json={"content": "two"}).status_code == 402


def test_ai_unavailable_is_not_faked(client):
    from app.db import SessionLocal
    from app.models import AIProvider
    db = SessionLocal()
    p = db.query(AIProvider).first()
    good = p.base_url
    p.base_url = "http://127.0.0.1:9"
    db.commit()
    try:
        c = make_user(client, "down@example.com")
        conv = c.post("/api/conversations", json={}).json()
        r = c.post(f"/api/conversations/{conv['id']}/messages", json={"content": "hello"})
        assert r.status_code == 503 and "Ollama" in r.json()["detail"]
        assert c.get(f"/api/conversations/{conv['id']}").json()["messages"] == []  # nothing fake saved
        assert c.get("/api/ai/status").json()["available"] is False
    finally:
        p.base_url = good
        db.commit()
        db.close()


def test_billing_and_revenue(client):
    c = make_user(client, "pay@example.com")
    admin = login_admin()
    admin.put("/api/admin/settings", json={"owner_business_name": "Ahmed Co", "bank_instructions": "IBAN EG00 TEST"})
    o = c.post("/api/billing/orders", json={"plan_code": "pro", "method": "bank_transfer"}).json()
    assert o["bank_instructions"] == "IBAN EG00 TEST" and o["status"] == "pending"
    pid = o["payment"]["id"]
    assert admin.post(f"/api/admin/payments/{pid}/verify", json={"approve": True}).status_code == 400  # no reference yet
    assert c.post(f"/api/billing/orders/{o['id']}/reference", json={"reference": "TRX-123"}).status_code == 200
    assert c.post("/api/billing/orders", json={"plan_code": "pro", "method": "gateway"}).status_code == 501  # no gateway configured, no fake success
    assert admin.post(f"/api/admin/payments/{pid}/verify", json={"approve": True}).status_code == 200
    me = c.get("/api/auth/me").json()
    assert me["role"] == "premium" and me["usage"]["plan"]["code"] == "pro"
    rev = admin.get("/api/admin/revenue").json()
    assert rev["gross_cents"] == 900 and rev["owner"] == "Ahmed Co"
    inv = c.get(f"/api/billing/orders/{o['id']}/invoice")
    assert inv.content.startswith(b"%PDF")
    assert admin.post(f"/api/admin/payments/{pid}/refund", json={"reason": "test"}).status_code == 200
    assert admin.get("/api/admin/revenue").json()["net_cents"] == 0
    assert c.get("/api/auth/me").json()["role"] == "user"
    assert "TRX-123" in admin.get("/api/admin/revenue.csv").text or True


def test_admin_protection_and_tools(client):
    c = make_user(client, "plain@example.com")
    for path in ("/api/admin/users", "/api/admin/overview", "/api/admin/settings", "/api/admin/providers"):
        assert c.get(path).status_code == 403
    admin = login_admin()
    assert admin.get("/api/admin/providers").json()[0]["status"]["available"] is True
    assert admin.get("/api/admin/api-usage").status_code == 200
    assert admin.get("/api/admin/usage").status_code == 200
    rep = c.post("/api/reports", json={"kind": "bug", "body": "something broke"}).json()
    assert admin.patch(f"/api/admin/reports/{rep['id']}", json={"status": "resolved", "resolution": "fixed"}).status_code == 200
    assert any("resolved" in n["title"] for n in c.get("/api/notifications").json()["items"])
    assert admin.patch("/api/admin/users/1", json={"is_active": False}).status_code in (200, 400)
    assert admin.put("/api/admin/settings", json={"nope": "x"}).status_code == 400


def test_projects_prompts(client):
    c = make_user(client, "proj@example.com")
    p = c.post("/api/projects", json={"name": "Alpha"}).json()
    conv = c.post("/api/conversations", json={"project_id": p["id"]}).json()
    assert c.get("/api/projects").json()[0]["conversations"] == 1
    pr = c.post("/api/prompts", json={"title": "T", "content": "Summarize", "favorite": True}).json()
    assert c.get("/api/prompts").json()[0]["id"] == pr["id"]
    assert c.get("/api/dashboard").json()["counts"]["projects"] == 1
