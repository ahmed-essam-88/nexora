import json
import os
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{tmp}/test.db"
os.environ["STORAGE_DIR"] = f"{tmp}/uploads"
os.environ["RUN_WORKER"] = "false"
os.environ["ADMIN_EMAIL"] = "root@example.com"
os.environ["ADMIN_PASSWORD"] = "RootPassw0rd!!"
os.environ["ADMIN_EMAILS"] = "boss@example.com"

import pytest


class FakeOllama(BaseHTTPRequestHandler):
    """A real HTTP server speaking the Ollama protocol, so tests exercise the real network code path."""
    def log_message(self, *a):
        pass

    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(json.dumps({"models": [{"name": "qwen2.5:1.5b", "size": 1}]}).encode())

    def do_POST(self):
        n = int(self.headers["Content-Length"])
        body = json.loads(self.rfile.read(n))
        last = body["messages"][-1]["content"]
        reply = "echo: " + last[:60]
        self.send_response(200)
        self.end_headers()
        if body.get("stream"):
            for w in reply.split(" "):
                self.wfile.write((json.dumps({"message": {"content": w + " "}, "done": False}) + "\n").encode())
            self.wfile.write((json.dumps({"done": True, "prompt_eval_count": 5, "eval_count": 3}) + "\n").encode())
        else:
            self.wfile.write(json.dumps({"message": {"content": reply}, "prompt_eval_count": 5, "eval_count": 3}).encode())


@pytest.fixture(scope="session")
def fake_ollama():
    srv = HTTPServer(("127.0.0.1", 0), FakeOllama)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_port}"
    srv.shutdown()


@pytest.fixture(scope="session")
def client(fake_ollama):
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app) as c:
        c.headers.update({"X-Nexora-CSRF": "1"})
        from app.db import SessionLocal
        from app.models import AIProvider
        db = SessionLocal()
        p = db.query(AIProvider).first()
        p.base_url = fake_ollama
        db.commit()
        db.close()
        yield c


def make_user(client, email, password="CorrectHorse123"):
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    c.headers.update({"X-Nexora-CSRF": "1"})
    r = c.post("/api/auth/register", json={"email": email, "password": password, "name": "T"})
    assert r.status_code == 200, r.text
    return c
