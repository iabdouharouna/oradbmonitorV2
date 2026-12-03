# Monitoring & Inventory API Contract — MVP (oradbmon)

## Purpose
Define implementable backend/frontend contract artifacts for prioritized MVP screens and domains aligned to `UI_maquette`, with phased expansion notes.

**MVP UI coverage (this contract):**
- `00_login_view.htm` (auth contract baseline already implemented in subtask 07; referenced here for flow alignment)
- `00_home_view.htm` (Supervision inventory, cards)
- `00_home_view2.htm` (Nouvelle connexion / target enrollment popup)
- `00_home_view3.htm` (Supervision inventory, table)
- `01_home_view.htm` (Historique des alertes) — contract-level/listing/filtering structures, manual/on-demand ingestion ready (no auto threshold engine/scheduler)
- `02_home_view.htm` (Alert Oracle / `alert.log` analysis) — on-demand analysis contract
- `03_home_view.htm`, `04_home_view.htm`, `05_home_view.htm/.2`, `06_home_view.htm`, `07_home_view.htm/.2` are acknowledged; detailed endpoint ownership is split across other subtasks (auth/users/settings/docs), but conventions below apply consistently.

## Conventions (MVP)

### Base path, format, auth
- **Base path**: `${API_BASE_PATH}` (default `/api`), JSON request/response (`application/json`) unless noted (file upload for alert log analysis may use multipart in implementation).
- **Auth**: JWT Bearer for protected endpoints (`Authorization: Bearer <token>`), consistent with subtask 07 baseline.
- **Timestamps**: ISO 8601 strings (UTC recommended), nullable when unknown.
- **IDs**: opaque strings (UUID recommended).

### Response envelopes and errors
- **Single resource**: prefer direct object response for simplicity, or `{ "data": ... }` envelope where already standardized by implementation; frontend contract should accept a consistent project choice (to be finalized in implementation, recommend direct objects + typed DTOs for MVP).
- **Collections**: paginated endpoints return `{ "data": [...], "meta": { "page", "page_size", "total", "total_pages" } }`.
- **Errors**: consistent error payload (FastAPI/global handlers) with non-sensitive `detail`/message; never leak secrets, stack traces in prod, ciphertext, or raw credential-bearing diagnostics.

### Pagination, filtering, sorting, time ranges
- **Pagination** (query): `page` (>=1, default 1), `page_size` (default 20, max TBD e.g. 100)
- **Sorting** (query): `sort_by`, `sort_order` (`asc|desc`) with endpoint-specific allowed fields
- **Common filters**: `q` (search text), `environment`, `status`/`supervision_status`, `target_id`
- **Time ranges** (where applicable): `date_from`, `date_to` (ISO 8601) or `period` preset (e.g. `24h`, `7d`, `30d`) for alert history/analysis lists
- **Freshness/status metadata**: include fields such as `last_checked_at`, `last_tested_at`, `last_collected_at`, `collecte_status`, `supervision_status`, `status_source` (placeholder/manual/test) where relevant to mockups

### Security and data handling
- Target enrollment/update accepts sensitive `password` input but **never** returns it.
- Stored Oracle credentials are encrypted at rest (Fernet) and decrypted only at point of use (e.g. test connection service).
- `last_test_error` and similar fields must be sanitized for client display.

## Screen-to-domain/endpoint mapping (prioritized MVP)

### 1. Login (`00_login_view.htm`) — **implemented baseline**
- **Domain**: Auth / app users
- **Endpoints**: `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`
- **DTOs**: `LoginRequest`, `LoginResponse`, `AuthUser`, `UserSummary`, `AuthMessageResponse` (`backend/app/schemas/auth.py`)
- **UI needs**: credentials submit, session token handling, current user display/menu bootstrap, FR/EN labels from frontend i18n

### 2. Supervision inventory — cards (`00_home_view.htm`) and table (`00_home_view3.htm`)
- **Domain**: Oracle targets inventory + supervision summary (placeholder-aware)
- **Primary endpoints (planned/contracted)**
  - `GET /api/targets` — list targets for cards/table
    - Query: `page`, `page_size`, `q`, `environment` (`dev|test|prod|all`), `supervision_status`, `sort_by`, `sort_order`, optional `view` hint (`cards|table`) ignored by backend
    - Response: paginated `TargetSummaryView` items + aggregate counters (`meta.counts`: total, supervised_auto/manual/placeholder counts as available)
  - `GET /api/targets/{target_id}` — target detail/summary (for actions/panels)
  - `POST /api/targets/{target_id}/test-connection` — on-demand connectivity test (updates/persists last test metadata)
  - `POST /api/targets/test-connection` (optional) — pre-save test for enrollment popup if UX requires (accepts transient credentials; no persistence)
- **DTOs**: `TargetCreateRequest`, `TargetUpdateRequest`, `TargetSummary`, `TargetSummaryView`, `TargetConnectionTestRequest`, `TargetConnectionTestResult`, `TargetsPageMeta` (see `backend/app/schemas/monitoring.py` and `backend/app/schemas/targets.py` evolution in implementation)
- **UI fields supported**: name, environment badge, host:port, service, Oracle user, supervision state, collecte placeholder, score placeholder, last used/checked timestamps, row/card actions

### 3. Nouvelle connexion popup (`00_home_view2.htm`)
- **Domain**: Oracle target enrollment + secret encryption
- **Primary endpoints (planned/contracted)**
  - `POST /api/targets` — create/enroll target (stores encrypted Oracle password)
  - `PUT/PATCH /api/targets/{target_id}` — edit target/config (password optional on update)
  - `POST /api/targets/test-connection` or `/api/targets/{id}/test-connection` — validate connectivity from form
- **Request DTO**: `TargetCreateRequest`/`TargetEnrollmentRequest` (name, host/ip, port, service_name, username, password, as_sysdba, environment, keep_in_inventory/notes options as confirmed)
- **Response DTO**: created `TargetSummaryView` (no secrets)
- **Behavior notes**: exact "Se connecter" vs "Enregistrer" flow requires confirmation; contract supports both save-only and save+test sequences.

### 4. Historique des alertes (`01_home_view.htm`)
- **Domain**: Alerts history (manual/on-demand ingestion possible; no auto threshold/scheduler)
- **Primary endpoints (planned/contracted)**
  - `GET /api/alerts` — paginated alert history
    - Query: `page`, `page_size`, `q`, `status` (`all|active|resolved`/detailed), `target_id`, `severity`, `source`, `date_from`, `date_to`, `period`, `sort_by`, `sort_order`
  - `GET /api/alerts/{alert_id}` — alert detail (if needed by UI drill-down)
  - `POST /api/alerts` (optional MVP/internal) — manual ingestion endpoint for tests/demo/data entry
  - `PATCH /api/alerts/{alert_id}` (optional) — acknowledge/resolve state changes if included in MVP
- **DTOs**: `AlertEvent`, `AlertEventDetail`, `AlertsPageMeta`
- **UI fields supported**: status filters/counts, search, target filter, severity, period, timestamps, message/source, export-ready row data (export endpoint/format TBD)

### 5. Alert Oracle / analyse `alert.log` (`02_home_view.htm`)
- **Domain**: On-demand alert log analysis
- **Primary endpoints (planned/contracted)**
  - `POST /api/alert-log/analyze` — run on-demand analysis
    - Request: multipart file upload (preferred per maquette drag/drop) and/or JSON with pasted content; optional `target_id`
    - Response: `AlertLogAnalysisResult` (summary, findings, metadata, analysis id if persisted)
  - `GET /api/alert-log/analyses` — list previous analyses (if persisted in MVP)
  - `GET /api/alert-log/analyses/{analysis_id}` — retrieve stored analysis result
- **DTOs**: `AlertLogAnalysisRequest`, `AlertLogAnalysisResult`, `AlertLogFinding`
- **Constraints**: no scheduled collection; file size/format limits and parsing rules to be finalized in implementation

## Monitoring data/status contract (implemented)
Collection is still manual/on-demand, but health scoring is now computed by the Deynao parity engine (`backend/app/services/monitoring/parity.py`) and exposed as an additive `overview` object on `LatestTargetState`.

- `collecte_status`: `not_configured` | `manual_only` | `pending` | `unknown`; the current FREEPDB1 target is `manual_only`.
- `last_collected_at`: timestamp of the last successful collection, `null` before any collection has completed.
- `score` and `score_label`: computed from the Deynao parity engine. `score` is an integer 0–100, or `null` when no weighted domain is available. `score_label` is `critical` | `warning` | `good` | `excellent` | `unknown`.
- Score bands (Deynao foundations): `>=80` excellent, `>=60` good, `>=40` warning, `<40` critical. The old `90`-point excellent threshold is removed. `global_score` remains the true weighted mean; only the rendered `status` / verdict may be bounded (see `verdict_bounded` / `verdict_bound_reasons` in `overview.global_health`).
- `verdict_bounded` is `true` only when the rendered verdict is **more severe than the numeric base verdict**. A base `warning` or `critical` is never bounded, even when `verdict_bound_reasons` is non-empty.
- `executive.action_plan` buckets available weighted views by the same foundations: `<40` immediate, `<60` priority, `<80` surveillance, `>=80` optimization (no `70`/`85` thresholds).
- `latest_by_domain`: unchanged, preserved verbatim for API compatibility. Scoring corrections do not alter its keys, shapes or values.
- `overview`: additive optional object on `LatestTargetState` with keys `global_health`, `instance`, `sessions`, `top_sessions`, `tablespaces`, `extended`, `alerts`, `files`, `backup`, `metrics`, `recommendations`, `domains`, `domain_cards`, `score_domains`, `score_info_domains`, `executive`. Changes to `latest.overview` are additive/compatible: new keys may appear, existing keys keep their meaning, and the current UI keeps working without a breaking migration.
- `performance`: additive optional object on `LatestTargetState` (sibling of `overview`, `null` when not built) carrying a Deynao-shaped Performance read model derived from real collector snapshots. It is produced by `build_performance_state()` in `backend/app/services/monitoring/parity.py`. Like `overview`, additions are compatible: new keys may appear, existing keys keep their meaning, and the current UI keeps working without a breaking migration. `latest_by_domain` remains unchanged and is preserved verbatim — the parity payload is derived from it, never written back into it.
- Unavailable domains are reported with `available=false` and `score=null`; no score is fabricated for missing collector data.
- `supervision_status` still reflects enrollment/test/manual state (e.g. `unknown`, `ok`, `error`, `disabled`); include `status_source`/`freshness_note` when useful for frontend clarity.

Example (trimmed):

```json
{
  "score": 78,
  "score_label": "warning",
  "overview": {
    "global_health": {
      "global_score": 78,
      "status": "warning",
      "verdict_bounded": true,
      "verdict_bound_reasons": [
        {"view": "backups", "kind": "critical", "score": 36, "cap_reason": null}
      ]
    }
  }
}
```

Here `score_label` / `status` are the rendered `warning` verdict; the numeric base verdict for `78` is `good` (`>=60`).

`verdict_bound_reasons` contract (`overview.global_health`):

- Exactly one reason per qualifying domain (available, weight > 0, `score < 40` or capped).
- A domain with `score < 40` produces `kind: "critical"` and outranks a capped domain; `critical` beats `capped` even when both apply.
- Sorted `critical` first, then `capped`; within each kind, worst (lowest) `score` first.
- `cap_reason` is preserved from the domain's `verdict_cap_reason` for `capped` reasons and is `null` for `critical` reasons.

Illustrative shape with both kinds (only `backups` sets a cap reason in the current engine):

```json
{
  "verdict_bounded": true,
  "verdict_bound_reasons": [
    {"view": "backups", "kind": "critical", "score": 36, "cap_reason": null},
    {"view": "journalisation", "kind": "capped", "score": 55, "cap_reason": "redo_not_multiplexed"}
  ]
}
```

The live 2026-11-24 FREEPDB1 payload reproduces Deynao's published licensing (42) and security (65) scores; no calibration divergence remains for those two views.

### `latest.performance` (additive, Deynao-shaped)

`performance` is an optional, additive object on `LatestTargetState`, exposed on `GET /api/monitoring/targets/{target_id}/latest-state` as `latest.performance`. It mirrors Deynao's `performance-details` shape so the Performance supervision page renders the same displayed data from real Oracle collectors. It is a pure projection of `latest_by_domain` snapshots (`performance`, `sessions`, `waits`, `instance`, `recommendations`) produced by `build_performance_state()` in `backend/app/services/monitoring/parity.py`; the source mapping is read only and never mutated.

Top-level shape (illustrative values; nested objects abbreviated with `{...}`, and empty arrays/maps here are examples, not necessarily MISSING):

```json
{
  "performance": {
    "memory": {"sga": {...}, "pga": {...}, "components": [], "data_available": true},
    "sessions": {"current": {...}, "by_type": {}, "top_consumers": [], "data_available": true},
    "cpu": {
      "usage": {...},
      "top_sql": [],
      "advanced_metrics": {...},
      "wait_classes": {"breakdown": [], "total_wait_time_sec": null, "data_available": false},
      "top_sessions": {"sessions": [], "data_available": false},
      "data_available": true
    },
    "io": {"stats": {...}, "top_segments": [], "data_available": true},
    "cache": {"buffer_cache": {...}, "library_cache": {...}, "data_available": true},
    "performance_metrics": {
      "transactions_per_sec": 0.0,
      "executions_per_sec": 0.0,
      "commits_per_sec": 0.0,
      "rollbacks_per_sec": 0.0,
      "avg_active_sessions": 0.0,
      "db_time_per_sec": null,
      "data_available": true
    },
    "recommendations": [],
    "health_indicators": {
      "performance_score": 78,
      "data_quality": "full",
      "score_computed_at": 1795508859.720292,
      "performance_breakdown": {...},
      "performance_pedagogy": {...}
    },
    "verdict_capped_attention": false,
    "verdict_cap_reason": null,
    "verdict_cap_components": [],
    "coverage": {
      "sources_total": 5,
      "sources_available": 5,
      "sources_unavailable": [],
      "unavailable_reasons": {},
      "coverage_state": "full"
    }
  }
}
```

**Additive / compatibility contract**

- `performance` is optional and additive (sibling of `overview`); it is `null` when the projection is not built. Consumers that ignore it are unaffected.
- `latest_by_domain` is preserved verbatim: the projection reads from it and never writes back, so existing keys, shapes and values are unchanged.
- New keys may be added to `performance` over time; existing keys keep their meaning. Consumers should ignore unknown keys.

**MISSING field semantics**

- Fields the collectors do not produce are never replaced with fabricated zeros. Scalars are `null`, lists are `[]`, maps are `{}`, and the owning section carries `data_available: false`. A `false` flag means "not collected", not "zero".
- Examples: `memory.components: []`, `sessions.by_type: {}`, `io.top_segments: []`, `cpu.usage.cpu_usage_per_sec: null`, `cpu.advanced_metrics.aas: null`, `io.stats.physical_reads` / `physical_writes` / `logical_reads: null`, `cache.library_cache.pins` / `hits` / `reloads: null`, `performance_metrics.db_time_per_sec: null`, and `recommendations[].sql_script: null` / `sql_script_metadata: {}` / `impact_score: null` / `impact_global: null`.
- `data_available` appears at section level (`memory`, `sessions`, `cpu`, `io`, `cache`, `performance_metrics`) and on nested blocks (`sga`, `pga`, `current`, `usage`, `advanced_metrics`, `wait_classes`, `top_sessions`, `stats`).
- `coverage` reports how many of the five source domains carried a payload: `sources_total = 5`, `sources_available`, `sources_unavailable`, `unavailable_reasons` (`"payload absent"` per missing domain) and `coverage_state` = `full` | `partial` | `none`. `health_indicators.data_quality` mirrors `coverage_state`.

**TIMING-derived fields**

- These depend on the caller-supplied `now` (and optional `timestamp`) passed to `build_performance_state()`; they are deterministic for a given input and are not stored as fixed facts.
- `health_indicators.score_computed_at`: Deynao-shaped epoch seconds (float), from `now.timestamp()` unless an explicit `timestamp` (ISO 8601 or numeric) is supplied. This is the one timestamp field that is an epoch number rather than the ISO 8601 string used elsewhere in this contract.
- `cpu.advanced_metrics.uptime_seconds`: integer seconds computed as `now -` the `instance` domain's `instance.startup_time`; `null` when `startup_time` is absent or unparseable. Naive startup timestamps are treated as UTC.
- `cpu.advanced_metrics.aas` and `db_time_per_sec`: prefer `v$sysmetric` rows (`group_id` 2, then 1). When `v$sysmetric` is empty, they are derived from cumulative `v$sys_time_model.db_time` (microseconds) divided by `uptime_seconds`; both stay `null` when either input is missing. `cpu_count` comes from `v$parameter.cpu_count`, and `aas_ratio` is `aas / cpu_count * 100`.
- `performance_metrics.commits_per_sec` and `performance_metrics.rollbacks_per_sec`: propagated from `activity.user_commits` / `activity.user_rollbacks`. These are cumulative `v$sysstat` counters, not true per-second rates; they are exposed under Deynao's per-second field names for shape parity and must be labelled accordingly by the UI. They are `null` when the collector did not provide the counter.

**Barème scores and sub-metrics (additive, auditable)**

- `health_indicators.performance_score` is the real score from `score_domain('performance', ...)` in the shared parity engine and follows the same bands and verdict rules as `overview`.
- `health_indicators.performance_breakdown` contains Deynao's five categories — `reactivity`, `memory`, `io`, `sql`, `contention`. Each category exposes `score`, `max_score`, `available`, `status`, `metrics` (raw collected values), and additive `details` (barème sub-criteria: `label`, `value`, `points`, `max_points`, `band`; may be empty when unavailable). This preserves auditability of metric precision without changing score semantics.
- When the barème cannot be computed, categories remain explicit/unavailable (`score: null`, `available: false`, `status: "unknown"`, empty `details`) and no value is fabricated.
- `health_indicators.performance_pedagogy` carries non-secret FR/EN explanatory copy.
- `verdict_capped_attention`, `verdict_cap_reason` and `verdict_cap_components` are derived from the same `score_domain('performance', ...)` result (`verdict_cap_components` is `["performance"]` when capped, otherwise `[]`); they are never forced.

**Security / data handling**

- The payload contains only metric values and non-secret explanatory strings. No Oracle credentials, tokens, passwords, connection strings or ciphertext are exposed, and Deynao's SQL remediation scripts are not copied: recommendation rows expose title/description/action only, with script fields left `null` / `{}`.

## DTO and schema artifacts (this subtask)
- `backend/app/schemas/monitoring.py` defines/extends contract-oriented DTOs for:
  - supervision summary/inventory views (cards/table rows, counters/meta)
  - target connection test request/response shapes
  - alert history and alert log analysis request/response models (MVP-aligned)
- `backend/app/schemas/targets.py` remains available for base target fields; implementation may refactor/compose shared models to avoid duplication while preserving compatibility.

## Phased expansion (deferred screens/domains)
- **Detailed supervision views (`*_supervision_view*.htm`)**: add metric-specific domains/endpoints (sessions, waits, storage, SQL, etc.) once Oracle collection scope is approved.
- **Automated supervision/alerting**: add scheduler jobs, collection runs, threshold rules, notification delivery status, and retention APIs.
- **Dashboards/live metrics**: add timeseries/aggregation endpoints and freshness SLAs; computed health scores with provenance are now implemented via the Deynao parity engine (`overview.global_health`).
- **Documentation/users/settings/auth-profile refinements**: extend contracts in owning subtasks while reusing pagination/filter/error conventions defined here.

## Unresolved semantics requiring confirmation
- Canonical labels/values for `supervision_status`, `collecte_status`, and `score` placeholders in cards/table.
- Enrollment popup submit behavior (save, test, save+test, connect-now) and resulting state transitions.
- Alert history canonical statuses/severities/sources and manual ingestion API exposure in MVP.
- Alert log analysis input modes (upload only vs upload+paste), persistence requirements, and max file size/retention.
- RBAC visibility/mutation rules across Supervision, Alerts, Alert Log Analysis, and Settings.

## ExternalScout consultation notes
- ExternalScout was consulted earlier for FastAPI/Pydantic v2 and related library patterns; no dedicated new external API-contract library was required for this documentation/schema-definition subtask.
- Implementation of endpoints should re-consult current FastAPI/Pydantic v2 docs (response models, pagination/filter query patterns, multipart uploads, error handling) at coding time if behavior/version-specific details arise.
