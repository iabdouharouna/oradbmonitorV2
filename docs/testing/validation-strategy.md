# Validation & Test Strategy (MVP) — oradbmon

## Purpose
Define the MVP validation/testing strategy and executable quality gates for `oradbmon` (FastAPI/Pydantic v2 backend, DuckDB embedded, APScheduler foundation disabled-by-default, python-oracledb thin mode, Fernet/JWT security; Vue 3/Vite/TypeScript/PrimeVue frontend), aligned with postponed MVP scope (no automatic collection/retention, no Oracle metrics scheduler).

This document covers what is implemented now, how to run validations, env-gated live Oracle integration testing (local DB by default per project request), and known/deferred gaps.

## Scope (implemented now)

### Backend (pytest, `backend/tests/`)
- **DB/bootstrap & app health (lifespan):** temp DuckDB per test, schema bootstrap, `schema_version`/ping checks, `/api/health/live`, `/api/health/ready`, `/api/version`.
- **Security / crypto:** Fernet encrypt/decrypt round-trip, optional helpers, invalid/missing key and wrong-key failures (safe errors), multi-key rotation-mode decrypt behavior (`cryptography` Fernet).
- **Auth/JWT & protected endpoints:** bootstrap admin login success, `/api/auth/me`, `/api/auth/logout`, `/api/auth/protected/ping`, invalid credentials rejection, missing/invalid token rejection (401). Assertions ensure no password/hash leakage in auth responses.
- **Oracle connection service (unit/mocked):** sanitized success/error mapping and validation without real DB/network; ensures raw secret values are not echoed in mapped messages.
- **Targets + monitoring API contracts (mocked Oracle):** target create/list and response sanitization (no plaintext password/ciphertext/internal fields), encrypted ciphertext stored in DuckDB (not plaintext), saved-target test and on-demand monitoring collect/latest-state contract checks with mocked connectivity/collector behavior.
- **Scheduler foundation:** disabled-by-default no-op state (`registered_jobs=[]`, not started), enabled-with-postponed-jobs-disabled registers no jobs (MVP-safe).
- **Live Oracle integration (env-gated):** real connectivity/target enroll + saved test + on-demand collect against local DB defaults (see below).

### Frontend (Vitest + Vue Test Utils, `frontend/src/**/*.spec.ts`)
- **Composable smoke/unit:** `useUiState` state transitions/loading/empty/error handling.
- **Router guard:** auth bootstrap/redirect behavior for public/protected routes and session-expired redirect reason (mocked auth store).
- **Component smoke:** `PagePlaceholder` loading/error/empty rendering with simple i18n stubs.

### Static/build validations
- Backend: `python3 -m compileall backend/app`.
- Frontend: `vue-tsc` typecheck and Vite production build (also used during development).

## Test/validation layers and intent

| Layer | Goal | Deterministic/CI-safe | Notes |
|---|---|---|---|
| Unit (backend) | Crypto/utils/service logic (Fernet, Oracle error mapping/validation, scheduler state) | Yes | No network/real Oracle |
| API/integration-lite (backend) | FastAPI routes + dependencies + DuckDB persistence via `TestClient`/lifespan | Yes | Temp DuckDB per test, mocked Oracle for target/monitoring flows |
| Security-sensitive checks | No secret leakage, protected endpoint enforcement, encrypted-at-rest credential behavior | Yes | Assert absence of password/ciphertext/JWT/plaintext secrets in responses and key fields |
| Live Oracle integration | Validate thin-mode connectivity and e2e target/test/collect against real DB | Env-gated | **Default target is local DB** (requested); requires credentials via env only |
| Frontend smoke/unit | Guards/composables/basic component rendering | Yes | jsdom + Vitest; no backend required |
| Build/type gates | Catch compile/type/build regressions | Yes | `compileall`, `vue-tsc`, `vite build` |

## Environment-gated live Oracle integration (default local target)

By request, live Oracle integration tests target the provided local database **by default**:
- `host=localhost`
- `port=1521`
- `service_name=FREEPDB1`
- `username=dbsnmp`

**Credentials must be provided via environment variables only (never hardcoded, never committed/logged).**

### Required env vars to run
- `RUN_ORACLE_INTEGRATION_TESTS=1` (or `true|yes|on`)
- `ORADBMON_TEST_ORACLE_PASSWORD=<secret>` (or `ORADBMON_TEST_ORA_PASSWORD`)

### Optional overrides
- `ORADBMON_TEST_ORACLE_HOST` (default `localhost`)
- `ORADBMON_TEST_ORACLE_PORT` (default `1521`)
- `ORADBMON_TEST_ORACLE_SERVICE` (default `FREEPDB1`)
- `ORADBMON_TEST_ORACLE_USER` (default `dbsnmp`)

### Example (do not persist secrets in shell history where avoidable)
```bash
cd backend
PYTHONPATH=. \
RUN_ORACLE_INTEGRATION_TESTS=1 \
ORADBMON_TEST_ORACLE_PASSWORD='<secret>' \
python -m pytest tests/integration/test_oracle_live_integration.py -q
```

If the env gate/password is missing, live tests are **skipped** with a clear reason (deterministic default CI behavior).

## Security-focused validation expectations
- **No secret leakage:** API responses must not include plaintext Oracle passwords, Fernet keys, JWT secrets, stored ciphertext/internal secret fields, or password hashes.
- **Credential handling:** Oracle passwords are accepted for create/test only, encrypted at rest (Fernet/BLOB) in DuckDB, and decrypted only at point-of-use (saved connection/collection paths).
- **Auth enforcement:** protected endpoints require valid bearer JWT; invalid/missing tokens rejected (401). Login failures do not disclose sensitive details.
- **Scheduler safety (MVP):** scheduler foundation must not auto-register/start postponed monitoring/retention jobs by default.

## Known gaps and deferred coverage (MVP-aligned)
- **Oracle metrics/scheduler/retention features postponed:** no automated collection jobs, retention execution, or metric-domain collectors beyond MVP connectivity/manual-safe placeholders; tests assert disabled/no-op behavior only.
- **Frontend coverage is minimal smoke-level:** no full component E2E/browser automation (Playwright/Cypress) and limited PrimeVue-heavy view interaction tests; current focus is guards/composables/basic render/build/type gates.
- **API contract breadth:** not all future domains/endpoints covered (alerts history ingestion/detail workflows, alert-log analysis persistence/parsing, users/settings full flows, scheduler admin APIs).
- **Environment-dependent runtime caveats:** local environments may miss runtime deps (e.g. `duckdb`, `httpx2` warning noise, frontend npm engine/audit warnings) or lack access to live Oracle; live integration remains env-gated.
- **Concurrency/soak/perf/security scanning:** no load tests, long-running scheduler soak, fuzzing, or SAST/DAST pipeline integration in MVP.
- **Auth hardening follow-ups:** no refresh-token/revocation/CSRF-hardening tests (MVP tradeoffs documented separately).

## References
- Internal: `docs/testing/quality-gates.md`, `docs/architecture/auth-and-jwt.md`, `docs/architecture/credential-encryption.md`, `docs/architecture/oracle-integration.md`, `docs/architecture/duckdb-persistence.md`, `docs/architecture/scheduler-and-jobs.md`, `docs/architecture/monitoring-api-contract-mvp.md`
- External guidance (fetched): `.tmp/external-context/fastapi-pytest-2026/fastapi-pytest-testing-guide.md`, `.tmp/external-context/vue-testing/vitest-setup-vue3-vite-ts.md`, `.tmp/external-context/vue-testing/smoke-tests-mocks-vue3-router-i18n-axios-primevue.md`
