# NEXORA

All-in-one AI workspace: chat with assistants, analyze documents and data, generate content, manage projects, share conversations, and bill customers. Self-hosted, open source, **no paid APIs, no subscriptions**.

![icon](icon-512.png)

## What is in the box
- **Frontend:** Next.js 14 (App Router) + React + TypeScript + Tailwind + Lucide + Recharts
- **Backend:** Python FastAPI + SQLAlchemy + Alembic migrations
- **Database:** SQLite (default, zero setup) or PostgreSQL (`DATABASE_URL`)
- **Auth:** Argon2id passwords, HTTP-only session cookies, CSRF header, login throttling, roles (user / premium / admin)
- **AI:** Ollama (local open models) or any OpenAI-compatible **local** server. If no model is running, the app says so. It never fakes answers.
- **Files:** PDF, DOCX, CSV, XLSX, TXT (pypdf, python-docx, pandas, openpyxl)
- **Background jobs:** DB-backed worker (document summaries)
- **Payments:** cash, manual bank transfer, and a gateway adapter interface. All revenue is recorded for the owner.

## Features
AI chat with history and 5 modes (general, coding, writing, research, data analyst) · streaming replies · document upload, summary and Q&A with sources · computed charts and data profile · image generation (local Stable Diffusion, optional) · projects · search across conversations · favorites and saved prompts · sharing with view/comment permissions, expiry and revoke · export to MD, TXT, JSON, DOCX, PDF · usage limits and plans · notifications · reports and complaints · dashboard · admin console (users, AI usage, API monitor and errors, plans and limits, AI providers, payments, refunds, revenue, reports, settings, audit log, email outbox) · landing, pricing and docs pages.

## Quick start
See [LOCAL_SETUP.md](LOCAL_SETUP.md). Short version:
```bash
cd backend && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-password' uvicorn app.main:app --port 8000
# new terminal
cd frontend && npm install && npm run dev      # http://localhost:3000
# AI (optional but needed for chat): install Ollama, then
ollama pull qwen2.5:1.5b
```
Or everything at once: `docker compose up --build`.

## Documents
[LOCAL_SETUP.md](LOCAL_SETUP.md) · [FREE_SERVICES.md](FREE_SERVICES.md) · [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) · [docs/BACKUP_RESTORE.md](docs/BACKUP_RESTORE.md) · [docs/API.md](docs/API.md) · [docs/LOCAL_AI.md](docs/LOCAL_AI.md) · [docs/AUDIT.md](docs/AUDIT.md) · `.env.example`

## Tests
`cd backend && pip install -r requirements-dev.txt && pytest` (11 end-to-end API tests over real HTTP, including a fake Ollama server). `bash scripts/audit.sh` checks for paid services. CI runs both plus the frontend build.

## License
MIT. You own the code, the data and the revenue.
