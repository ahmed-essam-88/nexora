# Final audit (run on the delivered code)

See the results recorded in the project README release notes and reproduce with:
```bash
bash scripts/audit.sh                 # paid API / prohibited service search + external hosts
cd backend && pytest -q               # auth, database, payments, AI-unavailable behavior
cd frontend && npm run lint && npm run build
```
What the audit checks: no paid AI API, no Firebase/Supabase/Stripe/analytics/maps references in source; the only external host in source code is none (all AI and image calls go to URLs you configure); the app starts locally; database operations and authentication are covered by tests; payment methods are separated (gateway payments can only be confirmed by a signed webhook, cash and bank transfer only by an administrator); every payment is recorded under the owner's configured business.
