#!/bin/sh
# A backend for the browser tests, with its own database and one admin.
# It starts empty each time, because the uploaded pictures don't outlive this container.
set -e
node tests/create-db.mjs fresh
npx medusa db:migrate --execute-safe-links
npx medusa user --email office@example.com --password test-only-password || true

# The sample shops are added through the running backend. The health check waits for them.
rm -f /tmp/ready
(
  until wget -q -O /dev/null http://127.0.0.1:9000/health; do sleep 1; done
  npx medusa exec ./src/scripts/add-sample-shops.ts few
  touch /tmp/ready
) &

exec npx medusa develop
