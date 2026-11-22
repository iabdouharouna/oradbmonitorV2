# Monitoring Data Model — MVP (oradbmon)

## Purpose
Define the MVP data model for inventory/supervision-oriented views aligned to `UI_maquette` (`00_home_view.htm`, `00_home_view2.htm`, `00_home_view3.htm`) and related monitoring placeholders, while respecting confirmed MVP constraints:
- **Oracle performance metrics collection is postponed**.
- **APScheduler/automatic periodic collection and retention jobs are postponed**.
- **Multi-target** Oracle inventory is in scope (IP/PORT/SERVICE_NAME, `python-oracledb` thin).
- Oracle credentials must be stored **encrypted (Fernet)**; no plaintext secrets in logs/responses.

This model supports UI/API contracts for inventory cards/table, enrollment, connection testing, and placeholder supervision/health state representation without requiring live metric pipelines.

## Sources of truth / references
- `.tmp/sessions/2026-11-20-oradbmon-oracle-monitoring/context.md`
- `docs/planning/ui-maquette-alignment.md`
- `docs/planning/mvp-scope-and-open-questions.md`
- Existing persistence foundation: `backend/app/db/schema.sql`, repositories in `backend/app/repositories/`
- API/schema placeholders: `backend/app/schemas/targets.py`, `backend/app/schemas/monitoring.py`

## MVP entity domains

### 1. Oracle Target (Inventory) — **core persisted entity**
Represents an enrolled Oracle database target shown in Supervision (cards/table).

**Persistence**: `oracle_targets` (DuckDB)
- `id` (PK, string/UUID)
- `name` (display name)
- `host_ip`, `port`, `service_name` (connection endpoint; multi-target)
- `oracle_username`
- `oracle_password_ciphertext` (BLOB, Fernet-encrypted; never plaintext)
- `oracle_password_key_id` (nullable; rotation metadata)
- `environment` (`dev|test|prod` or free label per UI; normalize in API/schema)
- `description` (nullable)
- `status` (inventory/supervision summary status placeholder, e.g. `unknown|ok|warning|error|not_configured`)
- `last_test_status` (nullable; e.g. `success|failed|not_tested`)
- `last_tested_at` (nullable timestamp)
- `last_test_error` (nullable **sanitized/non-sensitive** summary)
- `created_at`, `updated_at`

**MVP usage**
- Source for Supervision cards/table rows.
- Enrollment popup creates/updates records (with encrypted credential storage).
- Manual/on-demand "test connection" updates test status fields.

**Not in MVP**
- Live health score computation from collected metrics.
- Automatic supervision polling state transitions driven by scheduler.

### 2. Target Connection Test Result — **ephemeral API response / optional persisted metadata**
Represents outcome of an on-demand connectivity check (`python-oracledb` thin).

**Model (API/logical)**
- `target_id` (nullable for pre-save tests if supported later; MVP target-save flow TBD)
- `status` (`success|failed`)
- `tested_at` (timestamp)
- `latency_ms` (nullable, optional if measured)
- `message` (sanitized summary; no secrets, no raw sensitive driver details to clients)
- `details_code` (optional internal-safe code/category for UI mapping)

**Persistence strategy (MVP)**
- Persist summary on `oracle_targets` (`last_test_status`, `last_tested_at`, `last_test_error`, optionally `status`).
- No separate test-history table required for MVP (can be added later).

### 3. Supervision Summary View Model — **derived/read model for UI**
Aggregated view for home Supervision cards/table and summary counters.

**Fields (derived from targets + placeholders)**
- Target identity/display: `id`, `name`, `environment`, `host_ip`, `port`, `service_name`, `oracle_username`
- Supervision state: `supervision_status` (UI badge/state; placeholder-aware)
- Inventory flags: `in_inventory` / `monitored_auto` (if represented; default/placeholder semantics required)
- Freshness/collection placeholders (postponed metrics): `collecte_status`, `last_collected_at`, `last_checked_at`
- Health placeholders: `score` (nullable/placeholder), `score_label`
- Actions metadata: `can_test_connection`, `can_edit`, `can_delete` (authorization-dependent later)
- Timestamps: `updated_at`, `last_tested_at`

**Derivation rules (MVP)**
- No scheduler/metrics => `collecte_status` defaults to placeholder such as `not_configured` or `on_demand` (final label mapping to be confirmed).
- `score` may be `null`/`—` until metric domains are implemented.
- `supervision_status` may be derived from `last_test_status`/manual state when auto-supervision is unavailable.

### 4. Monitoring Snapshot / History Placeholder — **persisted placeholder entity**
Reserved for future/manual/on-demand snapshots; supports incremental evolution without schema redesign.

**Persistence**: `monitoring_snapshots`
- `id`, `target_id` (nullable FK-like reference), `source` (`manual|placeholder|future_collector`)
- `status`, `collected_at`, `payload_json` (non-secret structured payload placeholder), `notes`, `created_at`

**MVP usage**
- Optional storage for manual check snapshots or UI/demo data seeding via controlled flows.
- Not required for core inventory screens to function.

### 5. Alert History Item — **persisted placeholder/domain entity (non-metric engine)**
Supports Historique des alertes UI with manual/on-demand or externally ingested records in MVP.

**Persistence**: `alerts_history`
- `id`, `target_id`, `source` (`manual|supervision|alert_log|system` etc.), `category`, `severity`, `status` (`open|active|resolved|acknowledged` as applicable)
- `title`, `message`, `details_json`
- `triggered_at`, `resolved_at`, `acknowledged_at`, `created_at`, `updated_at`

**MVP usage**
- List/filter/detail-ready records for `01_home_view.htm` without automatic threshold generation.

### 6. Alert Log Analysis Run/Result — **persisted on-demand analysis entity**
Supports Alert Oracle / `alert.log` analysis screen with user-triggered processing.

**Persistence**: `alert_log_analyses`
- `id`, `target_id` (nullable), `source_filename`, `source_hash`, `analysis_status`
- `summary`, `findings_json`, `analyzed_at`, `created_by_user_id`, `created_at`

**MVP usage**
- Store analysis outputs for consultation/review; ingestion is on-demand (upload/content-based API flow to be finalized).

### 7. App Settings / Messaging Config — **persisted configuration entity (partial)**
Supports Paramètres screen data structures.

**Persistence**: `app_settings` (`key`, `value_json`, `is_sensitive`, `updated_by_user_id`, `updated_at`)
- Sensitive values must be encrypted or referenced indirectly (never plaintext).

## Relationships (logical)
- `oracle_targets (1)` — `(0..n) monitoring_snapshots`
- `oracle_targets (1)` — `(0..n) alerts_history` (nullable for system/global alerts)
- `oracle_targets (1)` — `(0..n) alert_log_analyses` (nullable if analysis uploaded without target association)
- `app_users (1)` — `(0..n) alert_log_analyses.created_by_user_id` (nullable until auth integration finalized)

## API-facing read models vs persistence
- **Persistence models** prioritize storage/security/audit-safe fields (ciphertext, sanitized errors, timestamps).
- **API DTOs** expose UI-aligned, non-secret fields and explicit placeholder/freshness metadata.
- **Mapping rule**: never expose `oracle_password_ciphertext`, key material, raw secret-bearing errors, or plaintext credentials in any DTO.

## Incremental evolution plan (post-MVP compatible)
- Add metric domain tables (timeseries/snapshots per metric class) without breaking inventory/summary DTOs.
- Introduce scheduler/collector run entities and retention metadata when APScheduler/collection is implemented.
- Promote placeholder supervision/score fields to computed fields with provenance (`computed_at`, `source`, `window`).
- Add alert rule/engine entities (thresholds, notification state) while preserving existing `alerts_history` read contracts where possible.

## Open questions impacting model semantics
- Exact meaning and source of `supervision_status`, `collecte_status`, and `score` in MVP without auto-collection (labels/values shown in UI).
- Whether `00_home_view2` "Se connecter/Enregistrer" implies save-only, save+test, and/or transient connect action.
- Whether alert log analyses must be persisted for all runs in MVP or can be response-only in some flows.
- Role/permission matrix affecting visibility and mutation capabilities in supervision/alerts/settings models.
