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

## Monitoring data/status contract (placeholder semantics)
Because metrics collection and scheduler are postponed, API responses must be explicit and non-misleading:
- `collecte_status`: recommended MVP values `not_configured` | `manual_only` | `pending` | `unknown` (final mapping TBD)
- `last_collected_at`: `null` when no collection pipeline exists
- `score`: `null` or omitted when not computed; UI may display `—`
- `supervision_status`: may reflect enrollment/test/manual state only (e.g. `unknown`, `ok`, `error`, `disabled`) until automated supervision exists
- Include `status_source`/`freshness_note` when useful for frontend clarity/debuggability

## DTO and schema artifacts (this subtask)
- `backend/app/schemas/monitoring.py` defines/extends contract-oriented DTOs for:
  - supervision summary/inventory views (cards/table rows, counters/meta)
  - target connection test request/response shapes
  - alert history and alert log analysis request/response models (MVP-aligned)
- `backend/app/schemas/targets.py` remains available for base target fields; implementation may refactor/compose shared models to avoid duplication while preserving compatibility.

## Phased expansion (deferred screens/domains)
- **Detailed supervision views (`*_supervision_view*.htm`)**: add metric-specific domains/endpoints (sessions, waits, storage, SQL, etc.) once Oracle collection scope is approved.
- **Automated supervision/alerting**: add scheduler jobs, collection runs, threshold rules, notification delivery status, and retention APIs.
- **Dashboards/live metrics**: add timeseries/aggregation endpoints, freshness SLAs, and computed health scores with provenance.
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
