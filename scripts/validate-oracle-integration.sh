#!/usr/bin/env bash
set -euo pipefail

# Env-gated live Oracle integration test.
# Defaults (by request): localhost:1521/FREEPDB1, user dbsnmp
# Required env: RUN_ORACLE_INTEGRATION_TESTS=1 and ORADBMON_TEST_ORACLE_PASSWORD (or ORADBMON_TEST_ORA_PASSWORD)

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

PYTHON_BIN="${PYTHON_BIN:-python3}"
BACKEND_PYTHONPATH="${PYTHONPATH:+$PYTHONPATH:}$ROOT_DIR/backend"

if [[ "${RUN_ORACLE_INTEGRATION_TESTS:-}" == "" ]]; then
  export RUN_ORACLE_INTEGRATION_TESTS=1
fi

echo "==> Running live Oracle integration test (env-gated)"
echo "    Target defaults: ${ORADBMON_TEST_ORACLE_HOST:-localhost}:${ORADBMON_TEST_ORACLE_PORT:-1521}/${ORADBMON_TEST_ORACLE_SERVICE:-FREEPDB1} user=${ORADBMON_TEST_ORACLE_USER:-dbsnmp}"

PYTHONPATH="$BACKEND_PYTHONPATH" "$PYTHON_BIN" -m pytest backend/tests/integration/test_oracle_live_integration.py -q
