# DuckDB Persistence Foundation (oradbmon)

## Purpose
This document describes the initial DuckDB persistence foundation implemented for **subtask 06**: connection/session management, startup bootstrap integration with FastAPI, initial schema/bootstrap strategy, and repository/service abstractions for transaction-safe CRUD/query operations.

## Scope (foundation)
- Embedded, file-backed DuckDB database configured via `DATABASE_PATH` (`app.core.config.Settings.database_path`).
- App-lifecycle initialization/shutdown in FastAPI (`backend/app/main.py` lifespan).
- Idempotent bootstrap schema and schema-version tracking.
- Cursor-per-unit-of-work pattern, transaction helper, and base repositories/services.
- Initial core tables for app users/auth metadata, Oracle targets (encrypted credential fields), and placeholders for monitoring snapshots, alerts history, alert-log analyses, and app settings.

Metrics/collection, scheduler, and domain business logic remain out of scope for this subtask.

## Key modules
- `backend/app/db/duckdb.py` — database path handling, connect/init, `DatabaseManager` lifecycle, cursor/transaction helpers, DB ping/schema-version helpers, FastAPI cursor dependency.
- `backend/app/db/schema.sql` — idempotent bootstrap DDL and initial schema baseline.
- `backend/app/api/deps.py` — persistence dependencies (`get_db_cursor`, `get_database_manager`).
- `backend/app/repositories/*.py` — cursor-based repository abstractions and parameterized CRUD/query methods.
- `backend/app/services/persistence/database.py` — database service / unit-of-work orchestration helpers.
- `docs/architecture/duckdb-persistence.md` — this document.

## Configuration and database path
- `Settings.database_path` (env: `DATABASE_PATH`, default `./data/oradbmon.duckdb`) defines the DuckDB file location.
- `ensure_db_directory(...)` creates the parent directory before connection.
- The database is file-backed and persistent across restarts (embedded mode).

## FastAPI lifecycle integration
- `app.main.lifespan` resolves settings from `app.state.settings`, calls `db_manager.startup(settings)` during startup, stores `db_manager` on `app.state`, and calls `db_manager.shutdown()` on shutdown.
- Startup is **fail-fast**: bootstrap/initialization errors propagate (connection is closed on init failure) to avoid running with an uninitialized persistence layer.
- `/health/ready` reports a lightweight DB check (`SELECT 1`) when initialized and degrades on failure (without exposing sensitive/internal details).

## Connection/session and concurrency model
- **Model**: single-process embedded writer with one app-managed long-lived `DuckDBPyConnection` (`DatabaseManager`).
- **Per-request/unit-of-work access**: use cursors (`connection.cursor()`) via `DatabaseManager.cursor()` / `cursor_scope()` / `get_db_cursor` dependency; cursors are always closed after use.
- **Thread-safety considerations**: DuckDB connections are not safely shared for concurrent calls; cursors provide isolated execution contexts per request/task. `DatabaseManager` guards startup/shutdown with an internal lock.
- **Transactions**: cursors have their own transaction context; use `transaction(cursor)` / `DatabaseService.unit_of_work()` for explicit begin/commit/rollback around related operations.
- **Concurrency/locking caveats**:
  - Embedded DuckDB is best suited to a single writer process; avoid multi-process writers on the same file.
  - Optimistic/concurrency conflicts may occur under contention; callers/services should handle retries at higher layers when needed (not implemented in this foundation).
  - Keep DB operations off the async event loop where blocking becomes significant (use sync route handlers/threadpool patterns in future API work).

## Schema/bootstrap and evolution strategy
- Bootstrap SQL is stored in `backend/app/db/schema.sql` and applied on startup via `initialize_database(...)`.
- DDL is written to be **idempotent** (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`) so startup can safely re-run.
- `app_meta.schema_version` is set/updated to the current bootstrap version (`SCHEMA_VERSION`) on initialization.
- **Current strategy**: bootstrap baseline + schema-version marker. Future changes should evolve to ordered, forward-only migrations (transactional where possible, applied based on `schema_version`, recorded in `app_meta`/migration history) with backup/testing discipline before destructive changes.

## Initial schema (baseline)
- `app_meta` — key/value metadata including `schema_version`.
- `app_users` — application users/auth metadata (stores `password_hash` only; no plaintext passwords).
- `oracle_targets` — multi-target inventory (`IP/PORT/SERVICE_NAME`, Oracle username, status/test metadata) with encrypted credential fields.
- `monitoring_snapshots` — placeholder history/snapshot records (collection/metrics postponed).
- `alerts_history` — placeholder alert records for MVP UI/API structures (manual/on-demand ingestion possible later).
- `alert_log_analyses` — placeholder on-demand `alert.log` analysis results.
- `app_settings` — application settings placeholders (sensitive values must not be stored plaintext).

## Repository and service abstractions
- `BaseRepository` provides cursor-backed helpers and parameterized query execution (`execute/fetchone/fetchall`) plus row-mapping utilities.
- Entity repositories (`users`, `oracle_targets`, `monitoring`, `alerts`, `settings`, `app_meta`) encapsulate SQL per table/domain and accept a cursor/connection per operation scope.
- `DatabaseService` provides app-level helpers (`cursor`, `unit_of_work`, health/schema checks, app_meta access) to coordinate transaction-safe operations.
- **Pattern**: inject/pass a per-request cursor into repositories/services; group related writes in an explicit transaction; avoid module-level shared mutable DB state in business logic.

## Security and audit-safe logging practices
- **No plaintext secrets in DB**: Oracle credentials must be stored encrypted (ciphertext, e.g. BLOB in `oracle_targets.oracle_password_ciphertext`) using application-layer encryption (Fernet). Key material is managed outside DuckDB (env/secure config/KMS in future hardening).
- **No plaintext passwords**: user passwords are represented as hashes (`app_users.password_hash`).
- **No secret logging**: initialization logs include only non-sensitive path/status context; readiness failures log generic warnings without sensitive/internal details.
- **Sanitized operational fields**: target test errors should store non-sensitive summaries (to be enforced by higher-level services when implemented).
- **SQL safety**: repositories use parameterized queries; do not interpolate untrusted input into SQL statements.

## Validation performed for this foundation
- Python syntax/compile checks for backend modules (e.g. `python3 -m compileall backend/app`).
- Basic app import/startup wiring checks where environment dependencies are available.
- Recommended manual smoke test (when deps installed): initialize app with a temp `DATABASE_PATH`, call startup, verify `app_meta.schema_version == "1"`, and perform a simple insert/read/delete through a repository inside a transaction.

## Future extensions (next subtasks)
- Auth/user bootstrap flows and password hashing/JWT integration.
- Secure credential encryption services (Fernet key handling/rotation metadata) and Oracle target CRUD/test endpoints.
- Alert/alert-log ingestion APIs and persistence workflows.
- Migration framework evolution beyond bootstrap baseline, retention/cleanup jobs, and scheduler integration (postponed per MVP decisions).
