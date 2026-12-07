#!/usr/bin/env bash
# Deploys dist/worker.js and its modules to Cloudflare Workers.
# Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in the environment.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] || [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  echo "Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID first." >&2
  exit 1
fi

node scripts/build.mjs
printf '{"main_module":"worker.js","compatibility_date":"2026-01-01"}' > dist/metadata.json

curl -sS --fail-with-body -X PUT \
  "https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/workers/scripts/qarenly" \
  -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  -F "metadata=@dist/metadata.json;type=application/json" \
  -F "worker.js=@dist/worker.js;type=application/javascript+module;filename=worker.js" \
  -F "assets.js=@dist/assets.js;type=application/javascript+module;filename=assets.js" \
  -F "amazon=@dist/providers/amazon.js;type=application/javascript+module;filename=providers/amazon.js" \
  -F "jumia=@dist/providers/jumia.js;type=application/javascript+module;filename=providers/jumia.js" \
  -F "noon=@dist/providers/noon.js;type=application/javascript+module;filename=providers/noon.js" \
  -F "http=@dist/lib/http.js;type=application/javascript+module;filename=lib/http.js" \
  | head -c 400
echo
echo "Deployed: https://qarenly.fkdc60.workers.dev"
