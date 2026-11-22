# oradbmon — MVP Operations Runbook

**Status:** MVP handoff (subtasks 01–18 complete; see `.tmp/tasks/oradbmon-oracle-monitoring/task.json`)  
**Scope:** Consolidated setup, configuration, security, storage, onboarding, scheduler behavior, UI usage, validation, and operational guidance for the implemented MVP baseline.  
**Primary references:** `README.md`, `docs/planning/*.md`, `docs/architecture/*.md`, `docs/frontend/*.md`, `docs/testing/*.md`, `docs/deployment/packaging-and-runtime.md`, `UI_maquette/`

---

## 1. Purpose and MVP scope summary

`oradbmon` is an Oracle database monitoring web application (FastAPI/Pydantic v2 backend, Vue 3/Vite/TypeScript/PrimeVue frontend, DuckDB embedded storage, `python-oracledb` thin mode, Fernet-encrypted stored Oracle credentials, JWT auth, APScheduler foundation).

### Confirmed MVP inclusions (implemented baseline)
- **Auth foundation:** JWT access-token login/me/logout baseline, protected-route handling, settings-driven bootstrap admin helper.
- **Oracle target inventory:** multi-target enrollment and management foundations for `IP/PORT/SERVICE_NAME`, on-demand connection testing, and Fernet-encrypted credentials at rest.
- **Supervision UI (MVP screens):** maquette-aligned supervision cards/table, filters/search, enrollment/test-connection dialog, on-demand collect/test actions, loading/empty/error states, explicit placeholder semantics.
- **Monitoring foundation:** on-demand/manual-safe collection (connectivity MVP), snapshot/latest-state persistence/read models, placeholder-aware status/freshness/score fields.
- **Scheduler foundation:** FastAPI lifecycle integration and config/job scaffolding present but **disabled by default** (no automatic collection/retention).
- **Frontend shell/auth/i18n foundations:** SPA shell/layout/navigation, login flow integration, FR/EN support baseline.
- **Quality gates and packaging integration:** automated tests/smoke checks, validation scripts/docs, integrated frontend build + FastAPI SPA serving, PyInstaller packaging spec/scripts/docs.

### Explicitly postponed (not active in MVP)
- Oracle performance metrics collectors and metric-driven dashboards/scores.
- Automatic/scheduled collection jobs and retention/cleanup execution.
- Full implementation depth for all non-supervision MVP screens beyond current foundations/contracts/placeholders (alerts history ingestion/workflows, alert-log parsing/persistence productization, users/settings full admin flows, profile nuances) where not yet finalized.

> Visual/UX reference: `UI_maquette/` is authoritative for intent/layout/components; implementation adapts to Vue/PrimeVue and real API behavior.

---

## 2. Repository and handoff artifacts

### Core implementation
- Backend: `backend/app/` (`api/`, `core/`, `db/`, `jobs/`, `repositories/`, `schemas/`, `services/`, `static/`, `main.py`, `server.py`, `runtime_paths.py`)
- Frontend: `frontend/src/` (router, stores, services/api, layouts/components/views, i18n, styles)
- Packaging: `packaging/oradbmon.spec`, `scripts/build-package.*`, `scripts/smoke-package.*`

### Planning and alignment
- `.tmp/sessions/2026-11-20-oradbmon-oracle-monitoring/context.md` (session source of truth)
- `.tmp/tasks/oradbmon-oracle-monitoring/` (task + subtasks 01–18)
- `docs/planning/ui-maquette-alignment.md`
- `docs/planning/mvp-scope-and-open-questions.md`
- `docs/planning/install-sh-handling.md`
- `docs/planning/dev-and-build-workflow.md`

### Architecture, frontend, testing, deployment
- Architecture: `docs/architecture/auth-and-jwt.md`, `docs/architecture/credential-encryption.md`, `docs/architecture/duckdb-persistence.md`, `docs/architecture/oracle-integration.md`, `docs/architecture/monitoring-api-contract-mvp.md`, `docs/architecture/monitoring-data-model-mvp.md`, `docs/architecture/mvp-collector-coverage.md`, `docs/architecture/scheduler-and-jobs.md`
- Frontend: `docs/frontend/ui-shell-alignment.md`, `docs/frontend/auth-integration.md`, `docs/frontend/mvp-screen-implementation.md`
- Testing/quality: `docs/testing/validation-strategy.md`, `docs/testing/quality-gates.md`
- Deployment/packaging: `docs/deployment/packaging-and-runtime.md`

### `install.sh` handling (traceability)
- **Outcome:** `install.sh` (repo root, OpenAgents Control installer, unrelated to oradbmon runtime) **was left untouched** throughout implementation/validation/packaging work.
- **Policy/reference:** `docs/planning/install-sh-handling.md`
- **Action for operators/reviewers:** verify no diffs touch `install.sh`; create separate project-specific automation only if explicitly approved later.

---

## 3. Prerequisites

### Development
- Python **3.11+** (venv recommended)
- Node.js LTS + npm
- Linux target/runtime alignment recommended for packaging validation
- Network access to target Oracle DBs for real connectivity tests (optional; live integration tests are env-gated)

### Runtime (integrated app / packaged)
- Writable, persistent filesystem location for DuckDB file (`DATABASE_PATH`)
- Runtime-injected secrets/config (`JWT_SECRET_KEY`, `FERNET_KEY`, bootstrap/admin credentials as applicable)
- Oracle connectivity reachable from runtime host to `host:port/service_name` targets (`python-oracledb` **thin mode**, no Oracle Client required)

---

## 4. Setup and run

### 4.1 Development setup (backend + frontend)
```bash
# Backend (example)
python3 -m venv .venv
source .venv/bin/activate
pip install -e "backend[dev]"
cp backend/.env.example .env  # or backend/.env per your workflow; set values securely (no committed secrets)

# Run backend API
PYTHONPATH=backend python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# alternative: PYTHONPATH=backend python -m app.server

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```
- Vite dev proxy forwards `/api` to `VITE_DEV_API_TARGET` (default `http://localhost:8000`).
- In integrated/build mode, FastAPI serves SPA assets/fallback when built frontend assets are available (`frontend/dist` or synced `backend/app/static`).

### 4.2 Production-style integrated build (without packaging)
```bash
cd frontend
npm run build
cd ..
# serve via backend (app resolves frontend/dist or backend/app/static)
PYTHONPATH=backend python -m app.server
```

### 4.3 Packaged runtime (Linux, MVP)
```bash
# Build (prepared Linux build env)
bash scripts/build-package.sh

# Basic smoke test (writable working dir, runtime env/secrets configured)
bash scripts/smoke-package.sh dist/oradbmon/oradbmon 18080
```
- PyInstaller spec: `packaging/oradbmon.spec` (MVP `onedir` output `dist/oradbmon/`)
- Detailed packaging/runtime/rollback guidance: `docs/deployment/packaging-and-runtime.md`

---

## 5. Configuration and secrets (runtime-injected)

Configuration is loaded from environment variables / `.env` via `backend/app/core/config.py` (Pydantic Settings). **Never hardcode or log secrets.**

### 5.1 Core runtime settings
| Variable | Purpose | Notes |
|---|---|---|
| `APP_ENV`, `APP_DEBUG` | Runtime mode | Use non-debug in production-like runs |
| `API_HOST`, `API_PORT`, `API_BASE_PATH` | Bind/listen and API prefix | Launcher overrides: `ORADBMON_HOST`, `ORADBMON_PORT`; default API base `/api` |
| `CORS_ORIGINS`, `CORS_ALLOW_CREDENTIALS` | CORS policy | Configure for deployed frontend origins |
| `DATABASE_PATH` | DuckDB file path | Must be **writable/persistent** and outside bundled read-only paths |
| `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | JWT auth | Secret required for real auth; HS256 baseline |
| `FERNET_KEY` | Oracle credential encryption key | Required for credential encrypt/decrypt; supports comma-separated keys for rotation (`primary,old`) |
| `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_PASSWORD` | Bootstrap admin helper inputs | Use securely for controlled bootstrap/first-run scenarios only |
| `SMTP_*` | Messaging placeholders (MVP settings) | SMTP behavior may be partial/stub depending implementation; treat credentials as sensitive |
| `SCHEDULER_*`, `MONITORING_JOB_*`, `RETENTION_*` | Scheduler foundation controls | **Keep disabled by default in MVP** |

### 5.2 Secrets/key injection guidance
- Inject `JWT_SECRET_KEY`, `FERNET_KEY`, bootstrap/admin and SMTP secrets via environment variables, secret manager, or protected `.env` with strict permissions.
- Do not pass secrets via CLI args that may leak to shell history/process lists; do not commit `.env` secrets.
- Use separate keys/secrets per environment (dev/test/prod).
- Frontend must never receive/store Oracle credentials, Fernet keys, or JWT signing secrets.

---

## 6. Authentication, credentials, and key management

### 6.1 JWT auth baseline
- Endpoints: `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` (+ protected baseline checks).
- Access-token-only MVP baseline (no refresh token/rotation/revocation store implemented).
- Frontend stores token for SPA session bootstrap/guards (sessionStorage + in-memory pattern) — **MVP tradeoff** documented in `docs/frontend/auth-integration.md`; XSS hardening/HttpOnly-cookie flows are future improvements.

### 6.2 User/bootstrap handling
- App users stored in DuckDB with **password hashes only**.
- `ensure_bootstrap_admin()` helper can provision initial admin from configured settings when appropriate (idempotent pattern); operationalize carefully and rotate/change bootstrap credentials after first secure setup.

### 6.3 Oracle credential encryption (Fernet)
- Oracle target passwords are encrypted at rest in DuckDB (`oracle_targets.oracle_password_ciphertext` BLOB) via `cryptography` Fernet.
- Decryption occurs **only at point-of-use** (e.g. saved-target connection test/collection execution paths).
- API responses/repositories must not expose plaintext passwords, ciphertext, or key material.
- **Key rotation considerations:** transitional multi-key config supported by key manager design (`FERNET_KEY="primary,old"`); plan controlled rewrap/migration before removing old keys. Lost key material makes stored credentials unrecoverable (re-enrollment/reset required).

### 6.4 Security operating practices (mandatory)
- No logging of passwords, JWTs/tokens, Fernet keys, ciphertext, or secret-bearing connection strings.
- Validate/sanitize inputs and return non-sensitive error messages.
- Protect backups and secret material independently; enforce least privilege on hosts/files/processes.

References: `docs/architecture/auth-and-jwt.md`, `docs/architecture/credential-encryption.md`, `docs/planning/mvp-scope-and-open-questions.md`.

---

## 7. DuckDB storage and data handling

- Embedded, file-backed DuckDB managed by app lifecycle (`backend/app/db/duckdb.py`), idempotent schema bootstrap and schema-version tracking.
- Single-process writer model; per-operation cursors and transaction helpers for safe CRUD.
- **Operational guidance:**
  - Set `DATABASE_PATH` to a writable, persistent location (outside packaged bundle/temp dirs).
  - Stop service before file-level backup/restore when possible; preserve file permissions.
  - Plan restore/compatibility checks before rollback; avoid deleting data files during rollback.
- MVP stores app metadata/users/targets and monitoring/alerts/settings foundation structures; automated retention is **not** enabled by default.

Reference: `docs/architecture/duckdb-persistence.md`.

---

## 8. Oracle target onboarding and connectivity

### 8.1 Connection model
- Driver: `python-oracledb` **thin mode** (no Oracle Instant Client).
- Multi-target support with connection parameters: **host/IP, port, service_name, username, password** (and UI-aligned options such as environment/SYSDBA flag as applicable).
- Test probe performs lightweight connectivity validation (e.g. `SELECT 1 FROM dual`) with bounded timeout/sanitized error mapping.

### 8.2 Onboarding flow (MVP)
1. **Login** to the application.
2. Navigate to **Supervision**.
3. Open **Nouvelle connexion** (enrollment dialog).
4. Enter target details (`name`, host/IP, port, service name, Oracle username/password, environment/options).
5. **Tester la connexion** (transient/pre-save or saved-target test depending flow) to validate reachability/credentials.
6. **Save/Enroll** target (password encrypted at rest; never returned).
7. Use **on-demand** test/collect actions from cards/table views to refresh status snapshots.

### 8.3 Supervision/collection semantics (MVP)
- Collection is **manual/on-demand** (connectivity-focused MVP baseline). Scheduler-driven collection is postponed.
- UI/API expose placeholder-aware fields (`collecte_status`, `last_collected_at`, `score`/`score_label`, `status_source`, freshness notes) to avoid implying automated metrics/health scoring.

References: `docs/architecture/oracle-integration.md`, `docs/architecture/mvp-collector-coverage.md`, `docs/architecture/monitoring-api-contract-mvp.md`, `docs/frontend/mvp-screen-implementation.md`.

---

## 9. Scheduler behavior (MVP)

- APScheduler foundation is integrated with FastAPI lifecycle but designed to be **inactive by default**.
- Defaults: `SCHEDULER_ENABLED=false`, `MONITORING_JOB_ENABLED=false`, `RETENTION_JOB_ENABLED=false` (and safe tuning defaults).
- **Result:** no automatic monitoring collection and no automatic retention/cleanup jobs run in default MVP configuration.
- Job modules exist as placeholders/foundation for future enablement; retention placeholder is non-destructive.
- Operational caveats when eventually enabled: single scheduler runner/process, avoid duplicate workers/reload schedulers, respect `max_instances/coalesce/misfire_grace_time`, and protect embedded DuckDB (single-writer) access patterns.

Reference: `docs/architecture/scheduler-and-jobs.md`.

---

## 10. UI usage flow (MVP)

### 10.1 Login and shell
- Access login screen (`00_login_view` intent), authenticate with app credentials.
- Authenticated shell provides navigation aligned to maquette structure (Supervision, Historique des alertes, Alertes Oracle/analyse `alert.log`, Documentation, Paramètres, Utilisateurs, language/user controls as implemented).

### 10.2 Supervision (implemented MVP focus)
- **Views:** cards (`00_home_view`) and table (`00_home_view3`) toggle over same dataset.
- **Actions:** search/filter, refresh, per-target saved-connection test, per-target on-demand collect, open enrollment dialog.
- **Enrollment dialog (`00_home_view2` intent):** enter target fields, test connection, save target; feedback shown with sanitized messages.
- **States:** loading/empty/error/no-data and placeholder/freshness indicators.

### 10.3 Other prioritized screens (current status)
- **Historique des alertes (`01_home_view`) / Analyse `alert.log` (`02_home_view`) / Documentation (`03_home_view`) / Paramètres (`04_home_view`) / Utilisateurs (`05_home_view`, `05_home_view2`) / Langue & menu/mot de passe (`06`, `07`, `07_home_view2`)**: present in MVP plan/contracts/foundations with varying implementation depth; treat as partially implemented or placeholder-driven unless explicitly validated in your environment. Consult UI alignment and frontend docs for current coverage and deferred behaviors.

References: `docs/planning/ui-maquette-alignment.md`, `docs/frontend/ui-shell-alignment.md`, `docs/frontend/auth-integration.md`, `docs/frontend/mvp-screen-implementation.md`, `UI_maquette/`.

---

## 11. Validation and health checks

### 11.1 Runtime endpoints
- `GET /api/health/live` — liveness
- `GET /api/health/ready` — readiness (includes dependency checks; DB should be `ok` for healthy initialized state)
- `GET /api/version` — non-sensitive app metadata

### 11.2 Quality gates (deterministic by default)
```bash
bash scripts/validate-mvp.sh
# or follow docs/testing/quality-gates.md
```
Covers backend compile/tests (default mocked/unit/API + env-gated skips as configured), frontend typecheck/tests/build.

### 11.3 Env-gated live Oracle integration (default local target requested)
```bash
RUN_ORACLE_INTEGRATION_TESTS=1 \
ORADBMON_TEST_ORACLE_PASSWORD='<secret>' \
# optional overrides: ORADBMON_TEST_ORACLE_HOST/PORT/SERVICE/USER
bash scripts/validate-oracle-integration.sh
```
- Default target: `localhost:1521/FREEPDB1`, user `dbsnmp`
- Credentials **env-only**; skipped when gate/password not provided.

### 11.4 Packaging smoke (when artifact built)
```bash
bash scripts/smoke-package.sh dist/oradbmon/oradbmon 18080
```
Validates startup + live health and best-effort ready/SPA checks.

References: `docs/testing/validation-strategy.md`, `docs/testing/quality-gates.md`, `docs/deployment/packaging-and-runtime.md`.

---

## 12. Troubleshooting quick notes
- **Startup/ready failures:** verify `DATABASE_PATH` is writable/persistent, required secrets set (`JWT_SECRET_KEY`, `FERNET_KEY`), and DB bootstrap permissions.
- **Auth issues:** confirm secret/algorithm config, token expiry, and bootstrap/admin provisioning path; check 401/403 semantics.
- **Oracle test/collect failures:** validate host/port/service/credentials/network reachability and thin-mode constraints; review sanitized error messages/codes (no raw secrets).
- **SPA not loading in integrated/packaged mode:** ensure frontend build exists/synced (`frontend/dist` or `backend/app/static`) and API base path/proxy/origin config is correct.
- **Scheduler unexpectedly inactive:** expected in MVP unless explicitly enabled; if enabling later, verify flags, single-runner deployment, and job registration logs/state.

For detailed packaging rollback/troubleshooting and test caveats, see `docs/deployment/packaging-and-runtime.md` and `docs/testing/quality-gates.md`.
