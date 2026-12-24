#!/bin/sh
# Starts a backend on its own test database, runs the tests against it and stops.
set -e
node tests/create-db.mjs
npx medusa db:migrate --execute-safe-links > /tmp/migrate.log 2>&1 || { cat /tmp/migrate.log; exit 1; }
npx medusa develop > /tmp/server.log 2>&1 &
tries=0
until wget -q -O /dev/null http://127.0.0.1:9000/health; do
  tries=$((tries + 1))
  if [ "$tries" -gt 60 ]; then
    cat /tmp/server.log
    echo "The backend did not start."
    exit 1
  fi
  sleep 2
done
node --test --test-concurrency=1 --test-reporter=spec tests/*.test.mjs
