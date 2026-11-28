# Run NEXORA locally with zero paid services

Needs: Python 3.10+, Node 20+ (22 recommended). Optional: Docker, Ollama.

## 1. Backend
```bash
cd backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env   # optional; or export variables
export ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='choose-a-long-password'
uvicorn app.main:app --port 8000
```
On first start the app applies the Alembic migration, seeds the plans (Free / Pro / Business), a default Ollama provider, and creates the owner account from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Interactive API docs: http://localhost:8000/docs

## 2. Frontend
```bash
cd frontend
npm install
npm run dev          # or: npm run build && npm start
```
Open http://localhost:3000 and sign in with the owner account. `/api/*` is proxied to the backend (`BACKEND_URL`, default `http://127.0.0.1:8000`).

## 3. Local AI (needed for chat and file Q&A)
Install Ollama (ollama.com), then `ollama pull qwen2.5:1.5b`. Chat shows "AI ready" when the model is found. See [docs/LOCAL_AI.md](docs/LOCAL_AI.md).

## 4. Optional
- **PostgreSQL:** set `DATABASE_URL=postgresql://user:pass@host:5432/nexora`. Migrations run automatically.
- **Email:** set `SMTP_*` (any free SMTP). Without it, verification and reset emails appear in Admin > Logs > Email outbox, and admins can create a reset link for a user. Email verification is optional (Admin > Settings).
- **Everything in Docker:** `docker compose up --build`.

## 5. Make yourself administrator
Option A: `ADMIN_EMAIL`/`ADMIN_PASSWORD` creates the owner at startup.
Option B: set `ADMIN_EMAILS=you@example.com`. The account that registers with that email becomes administrator. Register right away, then clear the variable.
