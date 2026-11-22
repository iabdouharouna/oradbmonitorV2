# MVP Collector Coverage (Subtask 11)

## Context and MVP constraints
- **Oracle performance metrics collection is postponed** per confirmed MVP scope decisions.
- **APScheduler/automatic periodic collection and retention are postponed**.
- Supervision/inventory UI still requires API/data structures and on-demand/manual-safe flows with explicit placeholder/freshness semantics (no misleading live-metric claims).

This subtask implements an **extensible collector/query/persistence foundation** compatible with those constraints.

## Implemented components
- `backend/app/repositories/monitoring_repository.py`
  - Extends `MonitoringSnapshotsRepository` with helpers for latest snapshot retrieval (`get_latest_by_target`, `list_latest_by_targets`).
- `backend/app/services/oracle/collectors/`
  - `base.py`: collector abstractions (`OracleCollector`, `CollectorContext`, `CollectorResult`, `CollectorDomain`), sanitized result payload contract, no-secret rules.
  - `connectivity.py`: **MVP-safe on-demand connectivity collector** using existing thin-mode connection test primitives (`OracleConnectionService`) with timeout-aware execution and sanitized success/failure mapping.
  - `registry.py`: `CollectorRegistry` + `default_collector_registry()` (extensible domain registration/resolution).
- `backend/app/services/monitoring/service.py`
  - `MonitoringService` orchestrates on-demand collection for one/many targets, per-target/per-domain isolation, snapshot persistence in DuckDB, and latest-state retrieval for UI-aligned supervision summaries.
  - Decrypts stored Oracle credentials **just-in-time** via `FernetCryptoService` for point-of-use collector execution; does not log or persist plaintext secrets.
- `backend/app/api/monitoring.py`
  - Endpoints: `POST /api/monitoring/targets/{target_id}/collect`, `POST /api/monitoring/collect`, `GET /api/monitoring/targets/{target_id}/latest`, `GET /api/monitoring/latest`, `GET /api/monitoring/snapshots`.
- `backend/app/schemas/monitoring.py`
  - Added request/response DTOs for on-demand collection, latest-state read models, and snapshot list responses.
- `backend/app/api/router.py`
  - Registers monitoring router.

## Collector coverage (MVP implemented now)
| Domain | Status | Mode | Purpose | Notes |
|---|---|---|---|---|
| `connectivity` | Implemented (MVP-safe) | On-demand/manual-safe | Validate target reachability/auth/network/service path and derive placeholder supervision state inputs | Uses thin-mode `SELECT 1 FROM dual` connectivity test; stores sanitized snapshot payload/error; no Oracle performance metrics queried |

## Data model / persistence behavior
- Snapshots persisted in existing `monitoring_snapshots` table (`target_id`, `source='on_demand'`, `status`, `collected_at`, sanitized `payload_json`, `notes`).
- Payloads include domain/status/summary/timing and sanitized error code/message when applicable.
- Latest-state API derives placeholder-aware fields for UI contracts:
  - `supervision_status` from latest snapshot/test outcomes (`ok|warning|error|unknown` fallback)
  - `collecte_status` = `manual_only` when snapshots exist, else `not_configured`
  - `score`/`score_label` remain placeholders (`null` / `—`) because metric scoring is postponed
  - `freshness_note` explicitly states metrics/auto-collection are postponed

## Resilience, security, and safety
- **Per-target/per-domain isolation**: batch and multi-domain collection continue on individual failures and aggregate sanitized errors.
- **Timeouts**: connectivity collector/service accept timeout budget hints (default 5s) and pass bounded connect timeout behavior through connection service.
- **Sanitized errors**: client/API/snapshot errors are mapped to non-sensitive messages/codes; raw driver traces/secret-bearing details are not exposed.
- **No plaintext secrets**: encrypted Oracle credentials decrypted only at point-of-use for execution; never logged, never stored in snapshots, never returned by APIs.

## Extension points (post-MVP / future subtasks)
- Register additional collectors (e.g. instance/session/waits/storage/SQL domains) in `CollectorRegistry` without changing API shape.
- Add normalized metric schemas/mappers and computed health scoring once Oracle metrics scope is approved.
- Introduce scheduler-triggered collection runs, retention/cleanup, and historical trend APIs (APScheduler/jobs/retention currently postponed).
- Enhance query execution helpers (allowlisted SQL, row caps, richer timeout/cancellation controls, pooling strategy) for read-only monitoring workloads.

## ExternalScout notes
- Existing fetched guidance consulted/reused during implementation planning: `python-oracledb` thin-mode connectivity/test and timeout/error patterns (`.tmp/external-context/python-oracledb/thin-mode-test-connection-fastapi.md`) and project security/API standards.
- Additional ExternalScout fetches for Oracle catalog/performance views and DuckDB snapshot/query optimization were **not required** for this MVP-safe placeholder/connectivity foundation; they should be consulted before implementing real metric-domain collectors.

## Validation notes
- Code-level checks performed: `python3 -m compileall backend/app` and targeted `py_compile` for new monitoring/collector modules and schemas.
- Runtime/DB integration validation is environment-dependent (DuckDB backend dependency may be missing in current environment); API flow verification should be performed in an isolated backend environment with dependencies installed and a configured `DATABASE_PATH`.
- No live Oracle instance required for this MVP-safe foundation; connectivity behavior/error mapping can be validated with mocks or environment-gated tests in later quality subtasks.
