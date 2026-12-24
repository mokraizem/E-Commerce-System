#!/bin/sh
# A backend for the browser tests, with its own database and one admin.
set -e
node tests/create-db.mjs
npx medusa db:migrate --execute-safe-links
npx medusa user --email office@example.com --password test-only-password || true
exec npx medusa develop
