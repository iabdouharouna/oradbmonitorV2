# Oracle Integration Foundation (oradbmon)

## Scope (Subtask 09)
This document describes the MVP foundation for Oracle connectivity and target registration/test flows:
- `python-oracledb` **thin mode** connectivity/test service (no Oracle Client dependency).
- Target service/API foundations for register/update/list/get and connection testing.
- Secure credential retrieval/decryption integration points (Fernet at rest, decrypt at point of use).
- Robust timeout/error mapping with non-sensitive client responses.
- Extension points for future pooling/multi-target scaling and monitoring query execution.

**Out of scope (MVP/postponed):** Oracle performance metric collectors, scheduler-driven monitoring, retention jobs, advanced dashboards.

## Components
- `backend/app/services/oracle/connection_service.py`
  - `OracleConnectionService`: validates params, builds thin-mode connect kwargs (host/port/service_name/user/password), performs on-demand test (`SELECT 1 FROM dual`), returns sanitized `OracleTestResult`.
  - Defaults: `tcp_connect_timeout=5`, `retry_count=0` (tunable/configurable later).
  - Error mapping: converts `oracledb.Error`/common cases (invalid creds, service/listener/network/timeout/account locked) to safe FR-friendly messages + non-sensitive `details_code`.
  - Never logs passwords or secret-bearing connection strings/DSNs.
- `backend/app/services/oracle/target_service.py`
  - `OracleTargetService`: coordinates DuckDB persistence (`TargetsRepository`) and crypto (`FernetCryptoService`) with connection tests.
  - Supports create/update/list/get/delete foundations and connection tests:
    - **Transient test**: uses request-provided parameters without persistence.
    - **Saved-target test**: loads target, decrypts stored password just-in-time, tests, persists sanitized `last_test_status`/`last_test_error`/status timestamps.
  - Handles missing/decryption failures safely (sanitized status/error, no plaintext exposure).
- `backend/app/api/targets.py`
  - Endpoints (API foundation): `GET /api/targets`, `POST /api/targets`, `GET /api/targets/{id}`, `PUT /api/targets/{id}`, `DELETE /api/targets/{id}`, `POST /api/targets/test-connection`, `POST /api/targets/{id}/test-connection`.
  - Uses Pydantic v2 request/response schemas and safe HTTP error responses.
- `backend/app/schemas/targets.py`
  - MVP contracts for target create/update/summary/list and connection test request/response (no secret fields in responses).
- `backend/app/repositories/targets_repository.py` + `backend/app/repositories/oracle_targets.py`
  - Persistence layer stores `oracle_password_ciphertext` (BLOB) and sanitized test metadata; response sanitization removes secret/internal fields.

## Connection model (thin mode)
- Uses `python-oracledb` default **thin mode** (pure Python, no Instant Client). Do **not** call `init_oracle_client()`.
- Multi-target parameters supported: `host` (IP/hostname), `port` (default 1521), `service_name`, Oracle `username`, `password`.
- Test connection is a short-lived standalone connection with bounded timeout and minimal probe query (`SELECT 1 FROM dual`), closed in `finally`.
- `as_sysdba` is represented in contracts for UI alignment; privileged connection mode support is environment/account-dependent and should be validated/extended carefully in future iterations.

## Security and secret handling
- **At rest**: Oracle passwords encrypted with Fernet (`oracle_targets.oracle_password_ciphertext`).
- **In use**: decrypt only at point of connection/test; do not persist plaintext.
- **In transit to API**: password accepted only in create/update/test request payloads over TLS (deployment concern); never echoed back.
- **Logging/errors**: no logging of passwords, ciphertext, tokens, keys, or secret-bearing DSNs. Client-facing messages are sanitized/actionable; detailed driver traces (if needed) should be logged only in sanitized form and never returned to clients.
- **Failure safety**: missing key, invalid ciphertext, or decryption failure results in safe errors and non-sensitive test status updates.

## Timeout and error mapping (MVP defaults)
- `tcp_connect_timeout=5s`, `retry_count=0` for interactive/on-demand tests to avoid long hangs.
- Probe: `SELECT 1 FROM dual`.
- Mapped categories (examples): invalid credentials, service/listener not reachable, host unreachable, timeout, account locked, generic connect failure/unexpected error.
- Raw Oracle/driver messages are not exposed directly; sanitized summaries are stored in `last_test_error` for UI display/support.

## Extension points
- **Pooling**: add pool manager keyed by target/config fingerprint for frequent checks/collectors (lifecycle-managed, bounded pool sizes, acquire/release semantics).
- **Multi-target scaling**: async/concurrent test orchestration with rate limiting/backpressure and per-target time budgets.
- **Monitoring query execution**: build reusable read-only query execution helpers/services with allowlisted SQL, timeouts, row caps, and metric normalization for future collector subtasks.
- **Resilience/observability**: circuit breakers/retry policies (careful with lockouts), structured sanitized metrics/log events, and richer classification codes.
- **Auth/connect modes**: TLS/wallet/external auth and validated SYSDBA/privileged modes as requirements evolve.

## Validation notes
- **Implemented checks**: Python compile/syntax validation for new modules and schemas; app-level import/runtime validation in this environment may be limited by missing optional runtime deps (e.g. `duckdb`).
- **Recommended validation when environment is ready** (isolated venv with backend deps and DuckDB):
  - `POST /api/targets/test-connection` with transient params against a reachable/non-reachable Oracle target returns sanitized success/failure.
  - `POST /api/targets` stores encrypted credential (ciphertext BLOB, no plaintext in responses/DB fields exposed).
  - `POST /api/targets/{id}/test-connection` decrypts at point-of-use and updates `last_test_status`/`last_test_error` safely.
  - Unit tests/mocks for connection service error mapping and timeout behavior (no live Oracle dependency required).

## External guidance consulted
- Project standards: `core/standards/security-patterns.md`, `core/standards/code-quality.md`, `development/principles/api-design.md`, `core/standards/documentation.md`.
- External (fetched): `python-oracledb` thin-mode connection/test guidance (`host/port/service_name`, `tcp_connect_timeout`, `retry_count`, `SELECT 1 FROM dual`, sanitized error handling, no secret logging) — `.tmp/external-context/python-oracledb/thin-mode-test-connection-fastapi.md`.
