# Scheduler and Jobs Foundation (MVP)

## Purpose
Define the APScheduler/FastAPI lifecycle foundation for `oradbmon` while preserving the MVP constraint: **automatic collection and retention are postponed**.

This subtask provides configuration and lifecycle wiring only. By default, the scheduler is **disabled** and **no monitoring or retention jobs are registered or started**.

## Scope (implemented foundation)
- Settings-driven scheduler configuration (`backend/app/core/config.py`, `backend/.env.example`).
- Optional scheduler manager/lifecycle helpers (`backend/app/core/scheduler.py`).
- FastAPI lifespan startup/shutdown wiring hooks (`backend/app/main.py`).
- Future job entrypoint placeholders (`backend/app/jobs/monitoring_jobs.py`, `backend/app/jobs/cleanup_jobs.py`).
- Documentation of safe defaults, operational caveats, and open decisions.

## Out of scope (MVP postponed)
- Automatic/scheduled Oracle metric collection.
- Automatic retention/cleanup execution.
- Scheduler persistence/job stores beyond in-process defaults.
- Multi-process/distributed scheduler coordination.

## Configuration flags and defaults

All scheduler behavior is controlled via environment-backed settings (pydantic-settings). Defaults are intentionally safe for MVP.

| Setting | Default | Purpose |
|---|---:|---|
| `SCHEDULER_ENABLED` | `false` | Master switch. Must remain `false` in MVP unless explicitly testing foundation. |
| `SCHEDULER_TIMEZONE` | `UTC` | Scheduler timezone (IANA recommended). |
| `SCHEDULER_SHUTDOWN_WAIT` | `true` | If enabled and running, wait for in-flight jobs during shutdown. |
| `SCHEDULER_MISFIRE_GRACE_TIME_SECONDS` | `60` | Default misfire grace window for future jobs. |
| `SCHEDULER_MAX_INSTANCES` | `1` | Prevent overlapping instances per job by default. |
| `SCHEDULER_COALESCE` | `true` | Coalesce missed runs when jobs are eventually enabled. |
| `MONITORING_JOB_ENABLED` | `false` | Future periodic monitoring collection toggle (**keep false in MVP**). |
| `MONITORING_JOB_INTERVAL_SECONDS` | `300` | Interval placeholder for future monitoring job. |
| `MONITORING_JOB_TIMEOUT_SECONDS` | `5` | Per-target timeout hint for future monitoring job runs. |
| `RETENTION_JOB_ENABLED` | `false` | Future cleanup/retention toggle (**keep false in MVP**). |
| `RETENTION_JOB_INTERVAL_SECONDS` | `86400` | Interval placeholder for future retention job. |
| `RETENTION_SNAPSHOTS_DAYS` | `30` | Retention window placeholder for snapshots. |
| `RETENTION_ALERTS_DAYS` | `90` | Retention window placeholder for alerts. |
| `RETENTION_ALERT_LOG_ANALYSES_DAYS` | `90` | Retention window placeholder for alert-log analyses. |

## Runtime behavior (MVP-safe)

### Lifespan integration
- App startup initializes DuckDB first, then invokes scheduler startup hooks.
- `startup_scheduler(...)` is **idempotent** and:
  - returns a no-op state when `SCHEDULER_ENABLED=false` (default), or
  - attempts to start APScheduler only when explicitly enabled.
- App shutdown invokes scheduler shutdown hooks (if running), then closes DuckDB.

### Job registration/start policy
- **Default (MVP):** no scheduler start required, no automatic jobs registered.
- Even if scheduler is started, monitoring/retention jobs are only registered when their individual flags are explicitly enabled.
- Job placeholders exist for future use but must not create automatic behavior by default:
  - `backend/app/jobs/monitoring_jobs.py`
  - `backend/app/jobs/cleanup_jobs.py` (non-destructive placeholder, no retention deletes applied)

### Manual/on-demand operations
- MVP monitoring remains **on-demand/manual-safe** via existing monitoring APIs/services (e.g. connectivity/collection endpoints and service methods).
- Scheduler foundation does not replace or auto-trigger these manual flows.

## Safety and resilience notes

### Embedded DuckDB (single-process considerations)
- Prefer a **single scheduler runner process**.
- Avoid overlapping jobs that write to DuckDB (`max_instances=1`, conservative intervals, coalescing).
- Keep jobs short/idempotent where possible; isolate per-target failures so one target does not abort the whole run.
- For async schedulers, blocking DB/driver work should be offloaded appropriately when jobs are eventually enabled.

### Misfire/overlap/error handling (foundation defaults)
- `coalesce=true`, `max_instances=1`, and `misfire_grace_time` configured by default for future jobs.
- Job wrappers should log failures without secrets and return sanitized summaries/statuses.

### FastAPI/uvicorn caveats
- `--reload` and multi-worker deployments can create duplicate scheduler instances/process behavior; run scheduler in one controlled process only when enabling jobs.
- In-memory scheduler state is non-persistent and not shared across processes.
- Foundation is designed to remain inactive in default/dev MVP configurations.

## Validation notes
- Static validation in this environment: `python3 -m compileall backend/app` and targeted module compile checks.
- Runtime startup with full dependency set (including APScheduler/DuckDB as applicable) was **not** fully validated here due to environment dependency availability constraints.
- No automatic collection/retention execution was enabled as part of this MVP foundation.

## Open decisions requiring confirmation (post-MVP enablement)
- Default monitoring schedule cadence and target selection scope when auto-collection is approved.
- Retention windows/policies per data type (snapshots, alerts, alert-log analyses) and deletion/archival behavior.
- Whether to expose scheduler health/status in API/admin UI and required RBAC.
- Deployment model for a single scheduler runner (dedicated process/leader election constraints).
- Need for persistent job store/audit trail vs in-memory scheduler semantics.

## External references consulted
- APScheduler 3.x and FastAPI lifespan guidance summarized in `.tmp/external-context/apscheduler/fastapi-scheduler-foundation.md` (official docs links included there).
