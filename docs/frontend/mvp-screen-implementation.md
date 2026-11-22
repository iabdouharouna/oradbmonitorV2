# MVP Frontend Screen Implementation — Supervision / Home (Subtask 15)

## Scope
Implements the MVP Supervision/home screen(s) aligned with `UI_maquette/00_home_view.htm` (cards), `UI_maquette/00_home_view3.htm` (table), and `UI_maquette/00_home_view2.htm` (enrollment/test-connection popup), using the existing authenticated SPA shell.

**Delivered now**: Supervision inventory cards/table toggle, search and filters, summary counters, typed API integration (targets + monitoring), enrollment dialog with transient "Test connection" and save flow, on-demand per-target test/collect actions, loading/empty/error states, responsive layout, and explicit MVP placeholder semantics.

**Out of scope / deferred**: Oracle performance metrics, automatic scheduler-driven collection, retention UI/automation, detailed `*_supervision_view*.htm` drill-down screens, advanced RBAC/permissions UI, and non-supervision MVP screens beyond existing placeholders.

## Implemented files
- `frontend/src/views/SupervisionView.vue` — routed supervision screen entry (composes dashboard component).
- `frontend/src/views/HomeView.vue` — alias/home entry composing supervision dashboard (compatibility with planned deliverable).
- `frontend/src/components/monitoring/SupervisionDashboard.vue` — main MVP supervision UI (toolbar, summary, cards/table views, dialog/actions/state handling).
- `frontend/src/services/api/endpoints/targets.ts` — typed target inventory/enrollment/test endpoints.
- `frontend/src/services/api/endpoints/monitoring.ts` — typed latest-state/collect/snapshot endpoints.
- `frontend/src/services/api/monitoring.ts` — monitoring API re-export (deliverable path).
- `frontend/src/services/api/index.ts` — API exports updated to include targets/monitoring.
- `frontend/src/types/api.ts` — typed request/response/view models for auth, targets, monitoring, and supervision UI composition.
- `frontend/src/i18n/locales/fr.json`, `frontend/src/i18n/locales/en.json` — supervision strings and labels.

## Maquette alignment (MVP)

| Maquette | Implemented elements | Notes |
|---|---|---|
| `00_home_view.htm` (cards) | Inventory cards, summary counters, search, environment/status filters, cards/table toggle, refresh/new-connection actions, per-target actions (test/collect) | Visual structure/hierarchy aligned with tokens/shell; exact pixel parity not required. |
| `00_home_view2.htm` (enrollment popup) | Modal dialog "Nouvelle connexion" with core fields (name, host/IP, port, service, user, password, env, SYSDBA, keep-in-inventory, description), independent **Tester la connexion** action, save action, inline validation/feedback | "Connect now/open dashboard" behaviors requiring metrics/live drill-down are deferred; save/test flows implemented against current backend contracts. |
| `00_home_view3.htm` (table) | Table view of same dataset with key columns (name, env, endpoint, service, user, supervision, collecte, score, last check, actions) | Shares same filters/search/state and data model as cards view. |

## Backend/API integration (typed)
- **Targets**: `GET /targets`, `GET /targets/:id`, `POST /targets`, `PUT /targets/:id`, `DELETE /targets/:id` (client available), `POST /targets/test-connection` (transient), `POST /targets/:id/test-connection` (saved).
- **Monitoring**: `GET /monitoring/latest`, `GET /monitoring/targets/:id/latest`, `POST /monitoring/targets/:id/collect` (on-demand), `POST /monitoring/collect`, `GET /monitoring/snapshots`.
- Frontend merges target inventory with latest monitoring states to render supervision status/collecte/last-check placeholders consistently.
- Auth/JWT handling, route guards, and 401/session-expiry behavior reuse existing Subtask 14 implementation (`axios` interceptors + auth store/router guards).

## UI states and interactions
- **States**: loading, error (with retry), empty (with CTA), and success/data views for cards and table.
- **Interactions**: refresh, view toggle (cards/table), search, environment filter, supervision-status filter, open enrollment dialog, transient connection test, create/save target, per-target saved-target test, per-target on-demand collect.
- **Feedback**: button loading indicators, success/warn/error messages for enrollment/test/save actions, sanitized server messages shown when provided.

## MVP placeholder semantics (explicit)
- Oracle performance metrics and score computation are **postponed**: score shown as placeholder (`—`/null).
- Automatic collection/scheduler and retention are **postponed**: collecte status defaults to placeholders such as `not_configured` / `manual_only`; "collect now" is manual/on-demand only.
- Freshness fields (`last_collected_at`, `last_checked_at`, `status_source`) reflect available manual/test/snapshot data and may be empty.
- UI includes an informational notice that metrics/auto-collection/retention are postponed in MVP.

## Security and data handling notes
- No Oracle passwords or secrets are rendered back after input; enrollment password is used only for transient test/save requests.
- Error messages are displayed as returned/sanitized by backend; frontend avoids logging secrets.
- Protected routes/APIs rely on existing JWT auth integration.

## Responsiveness and design alignment
- Responsive toolbar, summary grid, cards grid, and dialog (`breakpoints`) for desktop/tablet/mobile widths.
- Uses existing theme tokens/shell (`frontend/src/styles/theme/tokens.css`, layout components) and PrimeVue components (DataView/DataTable/Dialog/Select/Tag/Button/Input*).

## Validation notes
- Frontend validation run in this step: `npm run typecheck` and `npm run build` (see task execution report/results).
- Manual browser/E2E flow checks against a fully running backend depend on backend runtime dependencies and DB initialization in the environment (DuckDB/backend runtime availability may be limited outside configured env).

## Known limitations / follow-ups
- No pagination/sorting integration with backend query params yet (client-side render of returned datasets).
- Target edit/delete UI actions not exposed in MVP supervision screen (API client methods prepared).
- Enrollment "post-save behavior" (e.g. auto-test/connect/open detail) kept minimal pending product confirmation.
- Real-time updates/websocket refresh not implemented (manual refresh/on-demand actions only).
