# Quality Gates & Validation Commands (MVP) — oradbmon

## Purpose
Provide executable, repeatable validation commands (local/CI-oriented) and pass/fail criteria for MVP quality gates. Gates are designed to be deterministic by default; Oracle live integration is **env-gated** and targets the provided local DB by default when explicitly enabled.

## Prerequisites
- **Python:** 3.11+ (validated in dev/runtime envs; isolated venv recommended for backend tests/runtime deps such as `duckdb`)
- **Node/npm:** Node LTS + npm (frontend deps installed in `frontend/`)
- **Backend deps:** install from `backend/pyproject.toml` (incl. dev extras for `pytest`, `pytest-asyncio`, `httpx`, `ruff` where used)
- **No live Oracle required** for default gates (mocked/unit/API tests only)

## Gate 0 — Repository hygiene (always)
- `install.sh` at repo root must remain unchanged (project constraint).
- No secrets committed (passwords, JWT/Fernet keys, Oracle credentials, `.env` secrets).

## Gate 1 — Backend static/syntax check (fast)
```bash
python3 -m compileall backend/app
```
**Pass:** exit code `0`, all modules compile.

## Gate 2 — Backend automated tests (default, deterministic)
Run from repo root (recommended) or `backend/` with `PYTHONPATH` set:

```bash
# Repo root, using project/runtime venv python if available
PYTHONPATH=backend python -m pytest backend/tests -q
```

**Covers:** DB bootstrap/lifespan health checks, Fernet crypto/security cases, auth/JWT + protected endpoint enforcement, Oracle connection service sanitization/mapping (mocked), targets/monitoring API contracts with mocked Oracle and encrypted-at-rest assertions, scheduler disabled-by-default/no-auto-jobs behavior.

**Expected default result:** all non-gated tests pass; env-gated live Oracle test(s) skipped when gate env vars are not set.

## Gate 3 — Live Oracle integration tests (env-gated, default local target)
**Default target (by request):** `localhost:1521/FREEPDB1`, user `dbsnmp` (overridable via env vars).  
**Required:** `RUN_ORACLE_INTEGRATION_TESTS=1` and `ORADBMON_TEST_ORACLE_PASSWORD` (or `ORADBMON_TEST_ORA_PASSWORD`). **Credentials via env only.**

```bash
PYTHONPATH=backend \
RUN_ORACLE_INTEGRATION_TESTS=1 \
ORADBMON_TEST_ORACLE_PASSWORD='<secret>' \
# Optional overrides:
# ORADBMON_TEST_ORACLE_HOST=localhost ORADBMON_TEST_ORACLE_PORT=1521 \
# ORADBMON_TEST_ORACLE_SERVICE=FREEPDB1 ORADBMON_TEST_ORACLE_USER=dbsnmp \
python -m pytest backend/tests/integration/test_oracle_live_integration.py -q
```

**Pass:** real transient test + target create (encrypted) + saved-connection test + on-demand connectivity collect + latest-state checks succeed against reachable Oracle target.

## Gate 4 — Frontend typecheck (deterministic)
```bash
cd frontend
npm run typecheck
```
**Pass:** `vue-tsc` completes with exit code `0`.

## Gate 5 — Frontend smoke/unit tests (deterministic)
```bash
cd frontend
npm run test
```
**Pass:** Vitest suite passes (smoke/unit for composables, router guards, basic component states).

## Gate 6 — Frontend production build (deterministic)
```bash
cd frontend
npm run build
```
**Pass:** `vue-tsc -b && vite build` completes with exit code `0` (bundle size warnings are informational unless treated as policy failures).

## Optional / convenience validation entrypoints

### Scripts
- `scripts/validate-mvp.sh` — runs default deterministic backend+frontend gates (no live Oracle)
- `scripts/validate-mvp.ps1` — Windows/PowerShell equivalent
- `scripts/validate-oracle-integration.sh` — runs env-gated live Oracle integration test (requires env vars; defaults to local target)

### Make targets (if `make` available)
- `make validate` / `make test-backend` / `make test-frontend` / `make typecheck-frontend` / `make build-frontend`
- `make validate-oracle` (env-gated)

## Recommended MVP release/pre-merge gate set
1. `python3 -m compileall backend/app`
2. `PYTHONPATH=backend python -m pytest backend/tests -q` (live Oracle skipped unless gated)
3. `cd frontend && npm run typecheck && npm run test && npm run build`
4. (When Oracle env available/approved) run Gate 3 against `localhost:1521/FREEPDB1` with env-provided credentials
5. Confirm `install.sh` unchanged and no secrets/log leakage in changes

## Known limitations
- Live Oracle integration depends on network/DB availability and credentials supplied via env; default CI runs should keep it gated/skipped.
- Backend runtime validation may require a venv with `duckdb` and project dependencies installed.
- Frontend npm install may emit engine/audit warnings in some environments; gates rely on command exit status and deterministic outputs.
- Warning noise (e.g. Starlette/httpx TestClient deprecation warning) may appear without failing tests.
- Not covered by MVP gates: E2E browser flows, performance/load/soak, full security scanning, packaging artifact smoke tests (deferred to later subtasks).
