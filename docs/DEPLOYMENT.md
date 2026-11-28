# Deployment

## Your own server (recommended for real use)
1. A Linux VPS or home server. Install Docker.
2. `cp .env.example .env`, set strong `ADMIN_PASSWORD`, `COOKIE_SECURE=true`, `APP_URL=https://your.domain`, `CORS_ORIGINS=https://your.domain`.
3. `docker compose up -d --build`
4. Put a reverse proxy with HTTPS in front (Caddy is free and automatic): `your.domain { reverse_proxy localhost:3000 }`
5. Pull a model: `docker compose exec ollama ollama pull qwen2.5:1.5b`.

## Vercel (free demo, non-commercial)
Two Vercel projects from this repo:
- **API:** root directory `backend`. Environment: `DATABASE_URL` (Neon free Postgres), `RUN_WORKER=false`, `COOKIE_SECURE=true`, `APP_URL`, `CORS_ORIGINS`, `ADMIN_EMAILS`.
- **Web:** root directory `frontend`. Environment: `BACKEND_URL=https://<your-api>.vercel.app`.
Limits: no Ollama, no persistent disk, no background worker. See FREE_SERVICES.md.

## Payments
Admin > Settings: set the business name and bank instructions (shown to customers and on invoices), and enable or disable cash, bank transfer, gateway.
- **Bank transfer:** customer pays, submits the reference, admin confirms in Admin > Payments.
- **Cash:** admin confirms when received.
- **Online gateway:** implement `GatewayAdapter` in `backend/app/payments.py` (create_checkout, verify_webhook) and register it. Card data stays on the gateway page. A payment is marked paid only by a webhook with a valid signature, never by the browser. Gateway fees are charged by the gateway per transaction.
- Revenue report: Admin > Payments (gross, refunds, net, by month and method, CSV export). NEXORA takes no commission. Card numbers and CVV are never stored.

## Email
Set `SMTP_*`, or use the admin outbox and reset links.
