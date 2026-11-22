# Packaging & Runtime (Linux, self-contained MVP)

## Scope
This document defines the MVP production build and packaging/runtime integration for **oradbmon**:
- Build Vue 3/Vite frontend and serve it from FastAPI (SPA static assets + fallback routing)
- Package backend + built frontend assets as a self-contained runtime using **PyInstaller** (Linux target)
- Document runtime configuration, secrets/key injection, DuckDB storage, Oracle thin-mode constraints, validation/smoke tests, and rollback/troubleshooting

**Constraints honored:** `install.sh` (repo root) is not modified. `python-oracledb` runs in **thin mode** (no Oracle Client). Secrets/keys are injected at runtime (never embedded in source/package docs as plaintext).

## 1. Integrated frontend + backend runtime

### Frontend build
- Source: `frontend/`
- Production build output: `frontend/dist/` (Vite, `base: '/'`)
- Build command: `cd frontend && npm run build` (or `npm ci && npm run build`)

### FastAPI SPA serving integration
- Implementation: `backend/app/main.py`, `backend/app/runtime_paths.py`
- Behavior:
  - API routes are registered first under configured API base path (default `/api`)
  - SPA serving activates only when an `index.html` is found in a resolved static/dist directory
  - `/assets` is mounted when present
  - Catch-all route serves existing root files (favicon/manifest/etc.) when safe, otherwise falls back to `index.html`
  - `/api*` paths are never hijacked by SPA fallback
- Resolved SPA asset locations (dev + packaged candidates):
  - `frontend/dist`
  - `backend/app/static` (synced copy of built frontend for packaging/runtime fallback)
  - PyInstaller bundle paths (e.g. `<_MEIPASS>/frontend/dist`, `<_MEIPASS>/backend/app/static`) and optional overrides
- Optional override env vars:
  - `ORADBMON_FRONTEND_DIST_DIR` or `FRONTEND_DIST_DIR` (absolute/relative path containing `index.html`)

### Runtime entrypoints
- App factory: `backend/app/main.py:create_app()` / `app`
- Packaged/local server launcher: `backend/app/server.py` (`main()`), `python -m app` supported
- Server binds using settings/env overrides:
  - host: `ORADBMON_HOST` or `API_HOST`
  - port: `ORADBMON_PORT` or `API_PORT`

## 2. Packaging (PyInstaller, Linux)

### Files
- Spec: `packaging/oradbmon.spec`
- Build scripts: `scripts/build-package.sh`, `scripts/build-package.ps1`
- Smoke-test scripts: `scripts/smoke-package.sh`, `scripts/smoke-package.ps1`

### MVP packaging approach
- **Preferred mode:** `onedir` (`dist/oradbmon/`) for easier debugging and smoke testing (spec currently emits `COLLECT`)
- `onefile` can be added later by adapting the spec; expect different startup/extraction behavior and test separately
- Build on a Linux environment compatible with target runtime (glibc/Python baseline)
- `python-oracledb` thin mode only (no Oracle Instant Client bundled)

### Build flow (recommended)
```bash
# From repo root (Linux), in a prepared Python env
bash scripts/build-package.sh
```
The script:
1. Builds frontend (`frontend/dist`) unless `SKIP_FRONTEND_BUILD=1`
2. Syncs `frontend/dist` -> `backend/app/static` (runtime fallback/bundling)
3. Installs backend deps + `pyinstaller` unless `SKIP_PIP_INSTALL=1`
4. Runs `pyinstaller --clean --noconfirm packaging/oradbmon.spec`

**Output:** `dist/oradbmon/` (onedir) with executable `dist/oradbmon/oradbmon`

### PyInstaller notes (MVP)
- Entry script: `backend/app/server.py` (imports `app.main:app` in-process; avoids string module import edge cases in frozen mode)
- Bundles SPA assets when present (`frontend/dist`, `backend/app/static`)
- Includes dynamic-import hints/collection for common deps (`uvicorn`, `duckdb`, `cryptography`, `oracledb`, `apscheduler`, `passlib`) as a best-effort baseline; adjust spec if runtime import/module-not-found errors occur
- Do not write runtime data inside bundled/extracted read-only locations

## 3. Runtime configuration & secrets/key injection

### Configuration source
- Backend settings: `backend/app/core/config.py` (Pydantic Settings, env vars and optional `.env`)
- **No secrets/keys are hardcoded** and must not be committed or logged

### Required/important runtime settings (MVP)
| Variable | Purpose | Notes |
|---|---|---|
| `APP_ENV` | Runtime environment label | e.g. `production` |
| `API_HOST` / `API_PORT` | Bind host/port | Defaults `0.0.0.0:8000`; `ORADBMON_HOST`/`ORADBMON_PORT` override launcher |
| `API_BASE_PATH` | API prefix | Default `/api` |
| `DATABASE_PATH` | DuckDB file path | **Must point to a writable persistent location** outside bundle |
| `JWT_SECRET_KEY` | JWT signing secret | **Required for real auth usage**; inject via env/secret store |
| `JWT_ALGORITHM` | JWT algorithm | Default `HS256` |
| `FERNET_KEY` | Credential encryption key (Fernet) | **Required for Oracle credential encryption/decryption**; supports comma-separated keys for rotation (primary first) |
| `INITIAL_ADMIN_USERNAME` / `INITIAL_ADMIN_PASSWORD` | Bootstrap admin (MVP helper flows) | Inject securely for first-run/bootstrap only as needed |
| `CORS_ORIGINS` | Allowed origins | Configure for deployed frontend origin(s) |
| `SCHEDULER_ENABLED` (+ job flags) | Scheduler foundation | Keep `false` in MVP (no auto collection/retention) |

### Secrets handling guidance
- Inject `JWT_SECRET_KEY`, `FERNET_KEY`, admin/bootstrap credentials, and SMTP secrets via environment variables, secret manager, or protected `.env` file with strict permissions
- Do not print secrets in logs; do not pass secrets as CLI args that may be captured in shell history/process listings
- Rotate keys/secrets using controlled deployment procedures; for Fernet rotation use key list support and re-encryption/migration strategy as documented in architecture/security docs

## 4. DuckDB storage and writable paths

- DuckDB is embedded and initialized at app startup (`backend/app/db/duckdb.py`)
- `DATABASE_PATH` parent directory is created automatically if possible, but the target location must be writable/persistent
- **Packaged runtime:** run from or configure `DATABASE_PATH` to a writable directory (e.g. `/var/lib/oradbmon/oradbmon.duckdb`, or an operator-managed data folder). Do **not** store DB inside PyInstaller bundle/temp extraction paths
- Backups/migrations should be performed while service is stopped or with controlled procedures (single-writer embedded model)

## 5. Oracle runtime prerequisites/constraints (thin mode)

- Uses `python-oracledb` in **thin mode** (no Oracle Instant Client required)
- Target connectivity format: `IP/PORT/SERVICE_NAME` (multi-target)
- Network access from runtime host to Oracle listeners/DB endpoints is required
- Oracle credentials are stored encrypted (Fernet) in DuckDB and decrypted only at point-of-use
- MVP monitoring/collection is manual/on-demand and scheduler automation is postponed (keep scheduler/jobs disabled by default)

## 6. Packaged artifact validation / smoke tests

### Pre-build integration checks (recommended)
Run deterministic gates before packaging:
```bash
bash scripts/validate-mvp.sh
```

### Package smoke test (basic)
After build:
```bash
# from repo root, in a writable working dir with runtime env configured
bash scripts/smoke-package.sh dist/oradbmon/oradbmon 18080
```
Checks (best-effort/basic):
- process starts
- `GET /api/health/live` returns 200
- attempts `GET /api/health/ready` and SPA root `GET /`

### Manual verification checklist
- Open SPA root and confirm static assets load (no 404 for `/assets/*`)
- Validate API calls succeed through same origin (`/api/...`) if reverse-proxy/origin config matches
- Login/bootstrap flow works with configured JWT/admin settings (if enabled)
- Target enrollment/test/collect flows work against reachable Oracle (env-gated/manual validation)
- Confirm `DATABASE_PATH` is created/updated in writable persistent location

## 7. Rollback & troubleshooting

### Rollback
- Keep previous known-good packaged build (`dist/oradbmon` snapshot/archive) and configuration backup
- Stop current process, restore previous package directory, restore compatible config/secrets references, restart
- Preserve DuckDB data file and take backup before rollback if schema/app compatibility may differ
- If a release introduces incompatibilities, prefer forward-fix with tested migration; avoid deleting data files during rollback

### Common issues
- **App exits on startup:** missing/invalid `JWT_SECRET_KEY` or `FERNET_KEY`, invalid `DATABASE_PATH` permissions, or missing bundled assets/imports
- **`/api/health/ready` degraded:** DuckDB path not writable or initialization failure
- **SPA loads blank / 404 assets:** frontend not built/synced before packaging, wrong `base`/asset paths, or missing `frontend/dist`/`backend/app/static` in bundle
- **API 404 from SPA routes:** verify requests target configured `API_BASE_PATH` and reverse-proxy forwards `/api`
- **Oracle test/collection fails:** network reachability, listener/service name, credentials, or thin-mode/connectivity issues (no Oracle Client dependency expected)
- **PyInstaller runtime import errors:** add missing `hiddenimports`/`collect_submodules`/`collect_data_files` in `packaging/oradbmon.spec` and rebuild
- **`onefile` startup quirks:** prefer `onedir` for MVP diagnosis; validate temp extraction, permissions, and symlink behavior on target Linux

### Logging/diagnostics (safe)
- Inspect stdout/stderr and packaged smoke-test logs
- Use `/api/health/live` and `/api/health/ready` for basic runtime checks
- Do not enable verbose logging that may expose secrets/tokens/credentials

## 8. Related docs
- `docs/planning/dev-and-build-workflow.md`
- `docs/testing/quality-gates.md`
- `docs/testing/validation-strategy.md`
- `docs/architecture/duckdb-persistence.md`
- `docs/architecture/credential-encryption.md`
- `docs/architecture/auth-and-jwt.md`
- `docs/architecture/oracle-integration.md`
- `.tmp/external-context/pyinstaller/fastapi-vue-spa-linux.md`
