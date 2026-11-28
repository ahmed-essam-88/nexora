# Free services and dependencies

Everything required to run NEXORA is free and open source. Nothing needs a credit card.

## Runs on your machine (no external service)
| Component | License | Cost | Notes |
|---|---|---|---|
| Next.js, React, Tailwind, Lucide, Recharts | MIT | free | UI libraries. No paid UI kit. |
| FastAPI, SQLAlchemy, Alembic, Pydantic, uvicorn | MIT/BSD | free | Backend |
| argon2-cffi | MIT | free | Password hashing |
| pypdf, python-docx, openpyxl, pandas, reportlab | BSD/MIT | free | File processing, invoices, PDF export |
| SQLite | public domain | free | Default database |
| PostgreSQL | PostgreSQL License | free | Optional, self-hosted |
| Ollama | MIT | free | Local model runner. Replace with llama.cpp, LM Studio or vLLM through the "OpenAI-compatible" provider. |
| Open models (e.g. Qwen2.5) | check each model card (Qwen2.5 1.5B and 7B: Apache-2.0; some sizes use other licenses) | free | You pick the model. Verify its license for commercial use. |
| Stable Diffusion WebUI (optional images) | AGPL-3.0 | free | Model licenses vary. Needs a GPU for good speed. Off unless `SD_WEBUI_URL` is set. |

## Optional external services (none required)
| Service | When | Cost / limits | Replace with |
|---|---|---|---|
| Any SMTP server | email verification and reset | Many free tiers exist, with daily limits. Not required. Without SMTP, emails go to the admin outbox. | Admin-generated reset links |
| Payment gateway | online card payments | The gateway charges a processing fee per transaction (not a subscription). Documented in docs/DEPLOYMENT.md. Disabled by default. | Bank transfer and cash (built in) |

## Hosting the live demo (free tiers, with limits)
| Service | Plan | Limits and caveats |
|---|---|---|
| Vercel | Hobby (free, no card) | **Hobby is for non-commercial, personal use only.** Serverless functions: no persistent disk, no background worker, no Ollama. Use a paid or self-hosted server for a commercial launch. |
| Neon Postgres | Free (no card) | 1 GB storage and 100 compute-hours per project, scales to zero after 5 minutes idle (first request after idle is slower). Source: neon.com/pricing. |
| GitHub | Free | Public repository and Actions CI. |

## What does not work on the free live demo
- AI chat and file Q&A, because no model runs on Vercel. The app shows "AI offline" honestly. Everything else (accounts, files and charts, projects, prompts, sharing, billing, admin) works.
- Uploaded files are stored in temporary function storage and can disappear. For real file storage, self-host with a disk or add an S3-compatible adapter (MinIO is free and open source).

## Forbidden and absent
No Firebase, Firestore, Supabase, paid AI APIs, paid maps, paid auth, paid email, paid storage, paid analytics, or prepaid-credit services. `scripts/audit.sh` enforces this in CI.
