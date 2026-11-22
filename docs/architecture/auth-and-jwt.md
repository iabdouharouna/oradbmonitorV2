# Authentication & JWT Baseline (oradbmon)

## Scope (Subtask 07)
MVP foundation for application authentication in the FastAPI backend:
- JWT access-token issuance and validation (`HS256`, configurable expiry/secret).
- Password hashing/verification utilities for app users.
- Auth endpoints/contracts for frontend login flow: `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`.
- Protected-route dependency baseline and a simple protected check endpoint (`GET /api/auth/protected/ping`).
- Minimal bootstrap/admin provisioning helper (settings-driven) for first-access environments.

Refresh tokens, advanced session management, RBAC enforcement matrix, and account lifecycle flows beyond baseline are deferred to later subtasks.

## Key components
- `backend/app/core/security.py`
  - Passlib `CryptContext` password hashing/verification (`hash_password`, `verify_password`, `verify_and_update_password`).
  - JWT helpers: `create_access_token`, `decode_access_token` (required `sub`, `iat`, `exp`, `token_type=access` baseline claims; algorithm/secret from settings).
  - `oauth2_scheme` bearer extraction helper for protected dependencies.
  - Safe failure behavior: missing secret/config or invalid/expired tokens raise explicit auth/security errors; raw tokens/secrets are not logged.
- `backend/app/services/auth/service.py`
  - `AuthService` authenticates users against DuckDB `app_users` (password hashes only), updates `last_login_at`, and opportunistically upgrades password hashes when verification context indicates.
  - Issues JWT access tokens for authenticated users and resolves current user from token subject.
  - `ensure_bootstrap_admin()` creates an initial admin user from `INITIAL_ADMIN_USERNAME`/`INITIAL_ADMIN_PASSWORD` only when no users exist (idempotent/safe to re-run).
- `backend/app/api/auth.py`
  - Login endpoint validates credentials and returns `{ access_token, token_type, expires_in, user }`.
  - `get_current_user` dependency validates bearer token and loads active user from persistence.
  - `/me` returns authenticated user profile (non-sensitive), `/logout` is stateless for JWT baseline, `/protected/ping` validates protected access.
- `backend/app/schemas/auth.py`
  - Pydantic v2 request/response contracts (`LoginRequest`, `LoginResponse`, `TokenResponse`, `UserSummary`, `AuthUser`, etc.).
- `backend/app/api/router.py`
  - Registers auth router under API base path.

## Configuration and secrets
Settings sourced from environment/runtime config (`backend/app/core/config.py`), never hardcoded:
- `JWT_SECRET_KEY` (required in real environments): HMAC signing secret for JWTs.
- `JWT_ALGORITHM` (default `HS256`).
- `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` (default `60`).
- Bootstrap placeholders: `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_PASSWORD` (sensitive; use only for controlled bootstrap flows).

Security constraints:
- No plaintext passwords stored in DuckDB (`app_users.password_hash` only).
- No logging of passwords, hashes, JWTs, or secrets.
- Token validation enforces algorithm/claims and rejects malformed/expired/invalid tokens with generic auth errors.

## Endpoint contracts (MVP)
- `POST /api/auth/login`
  - Request: `{ "username": string, "password": string }`
  - Success `200`: `{ "access_token": string, "token_type": "bearer", "expires_in": number, "user": UserSummary }`
  - Errors: `401` invalid credentials, `403` inactive account, `500` generic auth failure
- `GET /api/auth/me` (Bearer token required)
  - Success `200`: `AuthUser`
  - Errors: `401` missing/invalid/expired token or unresolved user, `403` inactive account
- `POST /api/auth/logout` (Bearer token required)
  - Success `200`: `{ "message": "Logged out" }` (stateless client-side token discard in MVP)
- `GET /api/auth/protected/ping` (Bearer token required)
  - Success `200`: `{ "message": "Authenticated" }`

## Persistence integration
- Uses existing DuckDB foundation (`DatabaseManager` + cursor/transaction helpers) and `UsersRepository`.
- Login/auth resolution reads/writes via per-operation cursors and transactional updates for authentication side effects (e.g. hash upgrade, last login touch).
- Bootstrap admin creation inserts only when user table is empty.

## Assumptions and decisions pending confirmation
- **User provisioning model**: MVP assumes settings-driven bootstrap admin helper and repository-backed users; full admin UI/API user lifecycle and role-permission matrix are implemented in user-management subtasks.
- **Refresh strategy**: access-token-only baseline for MVP; no refresh token issuance/rotation/revocation yet.
- **Session behavior**: stateless JWT sessions; logout is client-side token discard (no server-side blacklist/revocation store in MVP).
- **Account security policies**: lockout/throttling, password complexity/reset flows, and MFA are not part of this baseline and require product/security confirmation.
- **Token subject/claims**: subject currently based on user identifier; claim set kept minimal (no sensitive data in JWT payload).

## Validation notes
- Code-level validation performed: `python3 -m compileall backend/app` and targeted `py_compile` for auth/security modules.
- Runtime/auth flow validation depends on backend dependencies being installed in the execution environment (`fastapi`, `python-jose`, `passlib`, `duckdb`, etc.). In environments missing these packages, app import/startup and endpoint integration tests cannot run; dependency installation in an isolated venv is recommended before functional verification.
- Recommended checks once deps/runtime are available:
  - bootstrap/create user -> `POST /api/auth/login` returns JWT and user summary
  - `GET /api/auth/me` with bearer token succeeds; missing/invalid token returns `401`
  - inactive user cannot authenticate/access protected endpoints (`403`)

## External guidance consulted
- Project standards: `core/standards/security-patterns.md`, `core/standards/code-quality.md`, `development/principles/api-design.md`, `core/standards/documentation.md`.
- External docs (fetched during implementation planning): `python-jose` JWT patterns (HS256, claims, decode/errors), `passlib` password hashing/CryptContext patterns, FastAPI auth dependency patterns.
