#!/usr/bin/env bash
set -euo pipefail

# Deterministic MVP validation gates (no live Oracle integration).
# Usage: bash scripts/validate-mvp.sh

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

PYTHON_BIN="${PYTHON_BIN:-python3}"
BACKEND_PYTHONPATH="${PYTHONPATH:+$PYTHONPATH:}$ROOT_DIR/backend"

echo "==> [1/5] Backend compileall"
"$PYTHON_BIN" -m compileall backend/app

echo "==> [2/5] Backend tests (pytest, live Oracle env-gated/skipped unless enabled)"
PYTHONPATH="$BACKEND_PYTHONPATH" "$PYTHON_BIN" -m pytest backend/tests -q

echo "==> [3/5] Frontend typecheck"
(cd frontend && npm run typecheck)

echo "==> [4/5] Frontend smoke/unit tests"
(cd frontend && npm run test)

echo "==> [5/5] Frontend build"
(cd frontend && npm run build)

echo "==> MVP validation gates passed"
