#!/usr/bin/env bash
set -euo pipefail

# Basic smoke test for a built oradbmon packaged runtime (onedir).
# Starts the server briefly and checks /api/health/live (and /api/health/ready best-effort).
#
# Usage:
#   bash scripts/smoke-package.sh [dist/oradbmon/oradbmon] [port]
#
# Notes:
# - Run from a writable working directory and provide required runtime env vars/secrets
#   (e.g. DATABASE_PATH, JWT_SECRET_KEY, FERNET_KEY) as needed by your environment.
# - Does NOT embed secrets.

BIN_PATH="${1:-dist/oradbmon/oradbmon}"
PORT="${2:-18080}"
HOST="${ORADBMON_HOST:-127.0.0.1}"
BASE_URL="http://${HOST}:${PORT}"

if [[ ! -x "$BIN_PATH" && ! -f "$BIN_PATH" ]]; then
  echo "ERROR: packaged executable not found: $BIN_PATH" >&2
  exit 1
fi

TMP_LOG="$(mktemp -t oradbmon-smoke.XXXXXX.log)"
cleanup() {
  if [[ -n "${PID:-}" ]] && kill -0 "$PID" 2>/dev/null; then
    kill "$PID" 2>/dev/null || true
    sleep 1
    kill -9 "$PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

echo "==> Starting packaged app: $BIN_PATH (host=$HOST port=$PORT)"
ORADBMON_HOST="$HOST" ORADBMON_PORT="$PORT" "$BIN_PATH" >"$TMP_LOG" 2>&1 &
PID=$!

echo "==> Waiting for readiness..."
READY=0
for i in $(seq 1 30); do
  if curl -fsS "$BASE_URL/api/health/live" >/dev/null 2>&1; then
    READY=1
    break
  fi
  if ! kill -0 "$PID" 2>/dev/null; then
    echo "ERROR: process exited during startup. Log:" >&2
    sed -n '1,200p' "$TMP_LOG" >&2 || true
    exit 1
  fi
  sleep 1
done

if [[ "$READY" -ne 1 ]]; then
  echo "ERROR: health endpoint not reachable at $BASE_URL/api/health/live" >&2
  sed -n '1,200p' "$TMP_LOG" >&2 || true
  exit 1
fi

echo "==> /api/health/live OK"
curl -fsS "$BASE_URL/api/health/live" || true
echo

echo "==> /api/health/ready (best effort)"
if curl -fsS "$BASE_URL/api/health/ready"; then
  echo
else
  echo "(ready endpoint not healthy yet or unavailable; check config/secrets/db path)"
fi

echo "==> SPA index (best effort)"
if curl -fsSI "$BASE_URL/" | head -n 5; then
  true
else
  echo "(SPA root check failed; verify bundled frontend assets)"
fi

echo "==> Smoke test completed (process will be stopped). Log: $TMP_LOG"
