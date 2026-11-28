# API

Interactive OpenAPI docs are served by the backend at `/docs` (Swagger UI) and `/openapi.json`.

- Auth: `POST /api/auth/register|login|logout`, `GET/PATCH /api/auth/me`, `forgot-password`, `reset-password`, `verify-email`, `change-password`, `sessions`.
- Every state-changing request must send `X-Nexora-CSRF: 1` and the session cookie.
- Chat: `/api/conversations` (+ `/messages`, `/stream`, `/export?format=`, `/share`), `/api/search?q=`.
- Files: `/api/files` (+ `/ask`, `/summarize`, `/charts`, `/analysis`, `/download`), `/api/images`, `/api/jobs/{id}`.
- Library: `/api/projects`, `/api/prompts`, `/api/notifications`, `/api/reports`, `/api/dashboard`, `/api/plans`, `/api/ai/status`.
- Billing: `/api/billing/methods|orders|orders/{id}/reference|orders/{id}/invoice|webhook/{gateway}`.
- Admin (role admin): `/api/admin/users|overview|usage|api-usage|plans|providers|payments|revenue|reports|settings|outbox|audit`.
