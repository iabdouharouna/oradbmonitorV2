# Frontend Auth Integration (MVP) — Subtask 14

## Scope
Implements frontend login/auth integration for `oradbmon` MVP aligned with `UI_maquette/00_login_view.htm` and backend JWT baseline (`/api/auth/login`, `/api/auth/me`, `/api/auth/logout`).

**In scope**: login UI + validation/feedback, API auth client, token handling/session bootstrap, route guards/protected navigation, session-expiry/logout handling, minimal shell user state integration.  
**Out of scope**: full user management flows, refresh-token rotation, RBAC UI enforcement matrix, advanced profile/password UI beyond placeholders.

## Implemented files
- `frontend/src/views/LoginView.vue` — PrimeVue-based login form (username/password), required-field validation, loading/error states, session-expired notice, redirect after success.
- `frontend/src/services/api/endpoints/auth.ts` — auth endpoint wrappers (`login`, `getCurrentUser`, `logout`).
- `frontend/src/services/api/http.ts` — axios request interceptor attaches bearer token (in-memory provider hook), response interceptor centralizes 401 handling hook.
- `frontend/src/services/api/index.ts` — exports auth endpoints and token/unauthorized hook helpers.
- `frontend/src/stores/auth.ts` — lightweight reactive auth store (token, user, bootstrap, login/logout, session-expired handling).
- `frontend/src/router/guards.ts` — global guard logic (public/protected routes, redirect to login with `redirect` and `reason=session_expired`, authenticated-user redirect away from login).
- `frontend/src/router/index.ts` — route meta updates and `router.beforeEach(authGuard)` integration.
- `frontend/src/components/layout/AppNavigation.vue` — displays authenticated user label/role and provides logout action wired to auth store/router.
- `frontend/src/types/api.ts` — auth/login/user response types.
- `frontend/src/i18n/locales/fr.json`, `frontend/src/i18n/locales/en.json` — login/auth validation and session/error strings.

## Auth flow (MVP)
1. User submits credentials on `/login`.
2. `POST /api/auth/login` returns JWT access token (+ optional user summary).
3. Token stored for SPA session and attached to subsequent requests as `Authorization: Bearer <token>`.
4. Store bootstraps/validates session via `GET /api/auth/me` (on guard/bootstrap when token exists).
5. Protected routes require authenticated state; unauthenticated access redirects to `/login` with `redirect`.
6. Logout calls `POST /api/auth/logout` (best effort) and clears local auth state.
7. 401 responses on authenticated requests trigger centralized session-expired handling and redirect to login (`reason=session_expired`).

## Token storage and security tradeoffs (MVP)
- **Current MVP choice**: token persisted in browser `sessionStorage` (with in-memory reactive state) to preserve session across reloads in the same tab and simplify SPA bootstrap.
- **Tradeoff**: browser-stored tokens are exposed to XSS risks if a script injection occurs (less safe than memory-only + secure backend session/refresh cookie patterns).
- **Mitigations applied**:
  - No token/password logging in frontend code paths.
  - Token attached centrally via axios interceptor (no ad-hoc header scattering).
  - 401 handling centralized to clear stale session state.
  - UI does not render secrets/tokens.
- **Future hardening (recommended)**: prefer memory-only access token + HttpOnly secure refresh-cookie flow with CSRF protections and token rotation/revocation strategy.

## Route protection behavior
- Public route: `/login` (`meta.public`).
- Protected app routes (supervision, alerts, alert-log, documentation, settings, users): `requiresAuth: true`.
- Guard bootstraps auth state before decisions.
- Unauthenticated protected navigation -> `/login?redirect=<target>&reason=session_expired?` (reason only when prior session expired).
- Authenticated navigation to `/login` -> redirected to `/supervision`.

## UI/UX alignment notes (`UI_maquette/00_login_view.htm`)
- Preserves centered branded auth panel, username/password fields, password visibility toggle, primary gradient submit button, FR/EN locale support.
- Adds MVP functional states required by integration: required-field validation, submit/loading state, invalid credentials/inactive-account/generic errors, session-expired notice.
- Responsive behavior retained for narrow/mobile viewports.

## ExternalScout consultation notes
- External guidance reviewed earlier/fetched in project context for SPA integration patterns (Vue Router, Axios, PrimeVue setup/patterns) in `.tmp/external-context/`.
- Implementation follows common Vue 3 + axios interceptor + router guard patterns; further live ExternalScout consultation is recommended for advanced refresh-token/CSRF-hardened auth flows if scope expands.

## Validation notes
- Frontend build/type validation should be run in `frontend/` (`npm run typecheck`, `npm run build`).
- End-to-end login flow requires backend runtime with dependencies installed (including DuckDB), configured JWT/bootstrap settings, and reachable API base URL (`VITE_API_BASE_URL` or proxy to `/api`).
