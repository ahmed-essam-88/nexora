#!/usr/bin/env bash
# Zero-subscription audit: fails if the source references paid APIs or prohibited services.
cd "$(dirname "$0")/.." || exit 1
BAD='openai\.com/v1|api\.openai|anthropic\.com|api\.anthropic|generativelanguage\.googleapis|firebase|firestore|supabase|stripe\.com|googletagmanager|google-analytics|mapbox|api\.cohere|replicate\.com|api\.openrouter'
echo "== Searching source for paid/prohibited services =="
if grep -rIniE "$BAD" --exclude-dir={node_modules,.next,.venv,.git,data,__pycache__} --exclude={audit.sh,package-lock.json,FREE_SERVICES.md,README.md} . ; then
  echo "FAIL: prohibited reference found"; exit 1
fi
echo "OK: none found"
echo "== External network requests in source (hosts) =="
grep -rIhoE "https?://[a-zA-Z0-9._-]+" --include=*.py --include=*.ts --include=*.tsx --exclude-dir={node_modules,.next,.venv,.git,tests} . | sort -u | grep -vE "localhost|127\.0\.0\.1|example\.com|w3\.org" || true
