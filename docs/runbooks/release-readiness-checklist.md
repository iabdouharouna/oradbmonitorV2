# oradbmon — Release Readiness Checklist & Execution Handoff (MVP)

**Purpose:** Consolidated readiness checklist mapped to MVP exit criteria and phased follow-ups, with explicit unresolved decisions, limitations, and operational/security controls required before broader rollout.  
**Primary sources:** `.tmp/sessions/2026-11-20-oradbmon-oracle-monitoring/context.md`, `.tmp/tasks/oradbmon-oracle-monitoring/task.json` + `subtask_01..18.json`, `docs/planning/*.md`, `docs/architecture/*.md`, `docs/frontend/*.md`, `docs/testing/*.md`, `docs/deployment/packaging-and-runtime.md`, `UI_maquette/`

---

## 1. Readiness status summary

| Area | Status | Evidence / notes |
|---|---|---|
| Planning, scope, UI alignment artifacts | **Ready (documented)** | `docs/planning/ui-maquette-alignment.md`, `docs/planning/mvp-scope-and-open-questions.md`, `.tmp/sessions/2026-11-20-oradbmon-oracle-monitoring/context.md` |
| Dependency-aware execution plan/tasks | **Complete** | `.tmp/tasks/oradbmon-oracle-monitoring/task.json` + `subtask_01..18.json` (subtasks 01–18 completed; `completed_count: 18`) |
| Backend core/auth/crypto/persistence/targets/monitoring foundations | **Implemented (MVP baseline)** | `backend/app/*`, `docs/architecture/*.md`; runtime validation performed in isolated env (DuckDB/APScheduler deps) |
| Frontend shell/auth/supervision MVP screens | **Implemented (MVP baseline)** | `frontend/src/*`, `docs/frontend/*.md`; typecheck/build/tests passed during validation cycles |
| Testing strategy and quality gates | **Implemented (deterministic + env-gated live Oracle)** | `backend/tests/`, frontend smoke specs, `scripts/validate-*`, `Makefile`, `docs/testing/*.md` |
| Integrated SPA serving + packaging plan/scripts/spec/docs | **Implemented (artifact build env-dependent)** | `backend/app/main.py`, `runtime_paths.py`, `server.py`, `packaging/oradbmon.spec`, `scripts/build-package.*`, `scripts/smoke-package.*`, `docs/deployment/packaging-and-runtime.md`; packaged binary smoke not executed in this environment |
| Runbooks and handoff docs | **Ready** | `docs/runbooks/mvp-operations-runbook.md`, this checklist, `README.md` |
| `install.sh` handling | **Compliant / traceable** | Left untouched; see `docs/planning/install-sh-handling.md` and §6 below |

---

## 2. MVP exit-criteria mapping

| MVP exit criterion (session/task intent) | Status | Evidence / handoff reference |
|---|---|---|
| Detailed dependency-aware plan in `.tmp/tasks/` covering discovery, scaffolding, backend/auth/storage, Oracle monitoring/scheduling foundation, frontend UI alignment, testing, packaging | **Met** | `.tmp/tasks/oradbmon-oracle-monitoring/task.json`, `subtask_01.json`–`subtask_18.json` |
| Subtasks separate standards-only `context_files` vs source/reference files and include requirements/reference context | **Met** | All subtask JSON files (`context_files`/`reference_files`) |
| Parallel-safe tasks marked with accurate dependencies/phasing | **Met** | Subtask dependency graph/statuses in task artifacts |
| MVP slice, phased follow-ups, and explicit assumptions/open questions captured before execution | **Met** | `docs/planning/mvp-scope-and-open-questions.md`, this checklist §4 |
| Execution included ExternalScout consultation for stack-specific libraries where needed | **Met (documented/fetched)** | `.tmp/external-context/.manifest.json` and `.tmp/external-context/*` (FastAPI, Pydantic settings, Vue/Vite/PrimeVue/router/axios/i18n, DuckDB, cryptography/Fernet, python-jose/passlib, python-oracledb, APScheduler, PyInstaller, testing) |

---

## 3. Release/readiness checklist

### 3.1 Configuration, secrets, and security controls
- [ ] **Runtime secrets injected securely** (`JWT_SECRET_KEY`, `FERNET_KEY`, bootstrap/admin credentials, SMTP secrets) via env/secret store/protected `.env`; none committed or logged.
- [ ] **Per-environment key/secret separation** applied (dev/test/prod); bootstrap credentials rotated/disabled after controlled first-run setup.
- [ ] **Fernet key rotation plan** confirmed (transitional `primary,old` support available; rewrap/migration procedure approved before old-key removal).
- [ ] **CORS/API base/origins** configured for deployment topology (`CORS_ORIGINS`, `API_BASE_PATH`, frontend origin/proxy).
- [ ] **Auth hardening posture accepted for MVP** (access-token-only baseline, frontend token storage tradeoff) or mitigation plan scheduled.

### 3.2 Persistence and Oracle operations
- [ ] **`DATABASE_PATH`** points to writable, persistent storage outside packaged bundle/temp paths; backup/restore procedure validated.
- [ ] **DuckDB operational mode acknowledged** (embedded single-writer; schedule maintenance/backups accordingly).
- [ ] **Oracle network/prereqs validated** for target environments (`IP/PORT/SERVICE_NAME` reachability, credentials, `python-oracledb` thin mode; no Oracle Client required).
- [ ] **Credential lifecycle confirmed** (encrypt-at-rest, decrypt-at-point-of-use, re-enrollment path if key loss/corruption).

### 3.3 Application behavior and UI flow
- [ ] **Login/auth flow verified** in target environment (bootstrap/admin strategy, login/me/logout, protected routes/session-expiry handling).
- [ ] **Supervision MVP flow verified** (target enrollment, transient/saved connection test, on-demand collect, cards/table/filter/search, loading/empty/error states, placeholder semantics).
- [ ] **Postponed semantics communicated to operators/users** (no automatic metrics/collection/score computation/retention in default MVP).

### 3.4 Scheduler and background processing
- [ ] **MVP default preserved:** `SCHEDULER_ENABLED=false`, `MONITORING_JOB_ENABLED=false`, `RETENTION_JOB_ENABLED=false` unless explicitly approved for controlled testing.
- [ ] **If enabling post-MVP jobs later:** single-runner deployment, overlap/misfire settings, DuckDB contention safeguards, observability, and rollback path approved.

### 3.5 Validation and packaging
- [ ] **Deterministic quality gates pass** in target CI/dev env: `bash scripts/validate-mvp.sh` (or equivalent commands in `docs/testing/quality-gates.md`).
- [ ] **Live Oracle integration test executed** against approved target(s) when environment available: `RUN_ORACLE_INTEGRATION_TESTS=1` + env-provided password/overrides (`scripts/validate-oracle-integration.sh`).
- [ ] **Packaged artifact built and smoke-tested** on target Linux environment: `bash scripts/build-package.sh` then `bash scripts/smoke-package.sh dist/oradbmon/oradbmon <port>`; verify SPA assets, API health, config/secrets injection, writable `DATABASE_PATH`.
- [ ] **Rollback package/config/DB backup plan rehearsed** per `docs/deployment/packaging-and-runtime.md`.

---

## 4. Explicit unresolved decisions requiring user confirmation (before full execution/rollout)

| # | Decision / confirmation needed | Why it matters | Current assumption / reference |
|---|---|---|---|
| 1 | **Bootstrap/admin provisioning method for real environments** (env-driven helper only, CLI/script, or first-run flow) and credential rotation policy | Secure first access and operational ownership | Settings-driven helper exists; exact production flow TBD (`docs/architecture/auth-and-jwt.md`, `docs/planning/mvp-scope-and-open-questions.md`) |
| 2 | **RBAC/permissions matrix** for Admin/Opérateur/Lecteur across Supervision, Alerts, Alert-log analysis, Settings, Users | Prevents unauthorized actions/data exposure | Roles observed in maquettes; enforcement details deferred (`docs/planning/mvp-scope-and-open-questions.md`) |
| 3 | **Auth hardening scope post-MVP** (refresh tokens, revocation, CSRF/HttpOnly cookie strategy, session policies) | Production security posture vs MVP simplicity | Access-token-only baseline + documented frontend tradeoff (`docs/frontend/auth-integration.md`) |
| 4 | **Dedicated profile screen behavior** beyond menu + logout + password change | UI/flow completeness vs maquette coverage | Hypothesized minimal profile support (`docs/planning/mvp-scope-and-open-questions.md`, `ui-maquette-alignment.md`) |
| 5 | **Enrollment popup final behavior** (“Se connecter” vs “Enregistrer”, save+test sequencing, post-success navigation) | User workflow clarity and API/state transitions | Contract supports variants; UX finalization pending (`docs/architecture/monitoring-api-contract-mvp.md`) |
| 6 | **Canonical supervision/collection/score display values** when postponed/unavailable | Consistent, non-misleading UI semantics | Placeholder-aware values implemented; canonical labels TBD |
| 7 | **Alert history model and ingestion workflow** (fields, severities/statuses/sources, manual ingestion endpoint exposure, acknowledge/resolve behavior) | Enables reliable alerts MVP operations | Contract/UI placeholders and open semantics (`docs/planning/mvp-scope-and-open-questions.md`, monitoring contract docs) |
| 8 | **Alert-log analysis input/persistence policy** (upload/paste modes, size/format limits, retention/history visibility) | Operational usefulness and storage/security impact | On-demand analysis foundation/placeholders; rules TBD |
| 9 | **Settings scope in MVP** (real SMTP send/test/reporting vs stub/simulated; license/health/journal data sources) | Avoids false expectations and integration risk | UI/persistence prioritized; external integrations may be partial |
| 10 | **Scheduler enablement criteria and defaults** (cadence, target scope, single-runner deployment model, health/status exposure) | Safe transition from postponed to automated operation | Disabled-by-default foundation only (`docs/architecture/scheduler-and-jobs.md`) |
| 11 | **Retention windows and cleanup policy** (snapshots, alerts, alert-log analyses; delete vs archive; auditability) | Storage growth, compliance, recoverability | Placeholders/config defaults exist; execution postponed |
| 12 | **Packaging/deployment target validation** (Linux distro baseline, service manager, reverse proxy/TLS termination, writable data paths, secret management platform) | Production operability and supportability | Scripts/spec/docs provided; built-artifact smoke in target env pending |
| 13 | **Oracle integration validation scope for rollout** (approved target list/environments, credential handling process, SYSDBA usage policy) | Confirms real-world connectivity/security readiness | Live e2e validated in isolated env against provided local DB; broader rollout targets TBD |

---

## 5. Known limitations and deferred follow-ups

### Functional/product
- **Oracle performance metrics, automated collection/scheduling, retention execution, and computed health scores are postponed** (MVP shows on-demand connectivity/status placeholders).
- **Detailed supervision drill-down domains** (`*_supervision_view*.htm` variants) and metric-specific APIs are deferred.
- **Non-supervision screens** (alerts history workflows, alert-log analysis productization, documentation content integration, settings integrations, full users/profile management) may be partial/placeholder pending final UX/API decisions.
- **No realtime streaming/websocket updates**; manual refresh/on-demand actions only.

### Quality/security/operations
- **Frontend automated coverage is smoke-level** (no full browser E2E/visual regression suite).
- **Backend/API coverage is MVP-focused**, not exhaustive across future domains, failure modes, load/concurrency, or security scanning pipelines.
- **JWT/session hardening** (refresh/revocation/CSRF/HttpOnly cookie patterns), advanced audit trails, and fine-grained authorization are deferred.
- **Packaged binary build/smoke on target Linux runtime** not executed in this environment; scripts/spec/docs must be validated in deployment-like conditions.

### Deferred phased follow-ups (post-MVP)
1. Confirm unresolved decisions (§4) and finalize contracts/UX semantics.
2. Implement full alerts/alert-log/users/settings/profile flows and RBAC enforcement.
3. Introduce approved Oracle metric collectors, scheduler enablement, and retention policies with operational safeguards.
4. Expand test coverage (E2E, integration breadth, perf/soak, security scans) and CI packaging validation.
5. Harden auth/secret/key management and deployment observability/backup-restore runbooks.

---

## 6. Safe operational/security practices (must-follow)

- **No secret leakage:** never hardcode or log passwords, JWT/Fernet secrets, tokens, ciphertext, or secret-bearing connection strings; sanitize errors/responses.
- **Secret/key management:** inject via env/secret store/protected files; separate per environment; restrict access; rotate with controlled procedures (Fernet multi-key transition + rewrap before old-key retirement).
- **Credential handling:** Oracle passwords encrypted at rest (Fernet) and decrypted only at point-of-use; if keys are lost/corrupted, affected credentials require re-entry.
- **DuckDB/storage:** use writable persistent `DATABASE_PATH` outside bundles; single-writer assumptions; backup before upgrades/rollback and validate restores.
- **Scheduler safety:** keep disabled by default in MVP; enable only with approved cadence/scope, single-runner deployment, and contention/overlap protections.
- **Packaging/runtime:** prefer `onedir` for diagnosis, run from writable locations, do not store DB/secrets in bundle/temp paths, and rehearse rollback.
- **Change control:** review diffs for secrets and for accidental modifications to protected/unrelated files.

---

## 7. `install.sh` handling confirmation (traceable)

- **Decision:** `install.sh` (repo root, OpenAgents Control installer, unrelated to oradbmon app/runtime) **must remain untouched**.
- **Observed outcome:** not modified during oradbmon implementation, validation, or packaging/documentation work.
- **Traceability:** `docs/planning/install-sh-handling.md` (policy/rationale), project runbooks/README/checklist reinforce constraint; release reviews should verify no diff to `install.sh`.

---

## 8. Handoff references index
- UI/UX alignment: `UI_maquette/`, `docs/planning/ui-maquette-alignment.md`
- Scope and decisions: `docs/planning/mvp-scope-and-open-questions.md`, `docs/planning/install-sh-handling.md`, `.tmp/sessions/2026-11-20-oradbmon-oracle-monitoring/context.md`
- Architecture: `docs/architecture/auth-and-jwt.md`, `docs/architecture/credential-encryption.md`, `docs/architecture/duckdb-persistence.md`, `docs/architecture/oracle-integration.md`, `docs/architecture/monitoring-api-contract-mvp.md`, `docs/architecture/monitoring-data-model-mvp.md`, `docs/architecture/mvp-collector-coverage.md`, `docs/architecture/scheduler-and-jobs.md`
- Frontend: `docs/frontend/ui-shell-alignment.md`, `docs/frontend/auth-integration.md`, `docs/frontend/mvp-screen-implementation.md`
- Testing/quality: `docs/testing/validation-strategy.md`, `docs/testing/quality-gates.md`, `backend/tests/`, frontend smoke specs, `scripts/validate-mvp.*`, `scripts/validate-oracle-integration.sh`
- Packaging/runtime: `docs/deployment/packaging-and-runtime.md`, `packaging/oradbmon.spec`, `scripts/build-package.*`, `scripts/smoke-package.*`
- Operations handoff: `docs/runbooks/mvp-operations-runbook.md`, `README.md`
