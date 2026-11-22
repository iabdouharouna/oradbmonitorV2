# Credential Encryption & Key Management (oradbmon)

## Scope (Subtask 08)
This document defines the MVP foundation for encrypting/decrypting sensitive Oracle target credentials stored in DuckDB using `cryptography` (Fernet), plus key management/operational guidance and integration points.

**In scope**: Fernet encrypt/decrypt service, key loading/validation from runtime config, persistence integration patterns for Oracle target credentials, failure/rotation considerations.  
**Out of scope (this subtask)**: full target CRUD API/UI wiring, Oracle connectivity implementation, automated key rotation jobs.

## Components
- `backend/app/services/security/key_management.py`
  - `KeyManager` loads/validates Fernet key material from `Settings.fernet_key` (`FERNET_KEY` env).
  - Supports **single key** (MVP default) or **comma-separated keys** for rotation mode.
  - In rotation mode, first key is **primary** (encrypt/new writes), all keys are accepted for decrypt (MultiFernet behavior).
  - Raises `KeyManagementError` for missing/invalid configuration (fail-safe).
- `backend/app/services/security/fernet_crypto.py`
  - `FernetCryptoService` provides `encrypt_text` / `decrypt_to_text` (and optional helpers).
  - Converts plaintext `str` <-> UTF-8 bytes and returns/stores Fernet token bytes.
  - Maps decryption/key failures to `CredentialEncryptionError` with non-sensitive messages.
- `backend/app/repositories/targets_repository.py`
  - `TargetsRepository` extends `OracleTargetsRepository` with encryption-aware helpers:
    - `create_with_secret(...)`, `update_with_secret(..., plaintext_password=...)`
    - `get_decrypted_password(target_id)` (explicit, point-of-use only)
    - `sanitize_for_response(...)` removes ciphertext/internal secret fields before API exposure
  - Base persistence remains in `backend/app/repositories/oracle_targets.py` (`oracle_password_ciphertext` BLOB, optional `oracle_password_key_id` metadata).

## Persistence integration (Oracle credentials)
- **At rest**: store only Fernet ciphertext bytes in `oracle_targets.oracle_password_ciphertext` (BLOB). Never store plaintext passwords.
- **Write path**: API/service receives plaintext password over TLS (future endpoint) -> encrypt via `FernetCryptoService` -> persist ciphertext via repository -> discard plaintext from memory scope/logs/responses.
- **Read/list path**: repositories/services must **not** return ciphertext or plaintext by default to API clients; use sanitized projections (`sanitize_for_response`).
- **Use path (e.g. connection test)**: fetch ciphertext record, decrypt just-in-time, pass credentials directly to Oracle connector, and avoid logging request/connection secrets or full DSNs containing secrets.
- **Key reference metadata**: `oracle_password_key_id` is reserved for future rotation/version tracking (MVP may remain null).

## Key management approach
### MVP
- **Source**: environment/runtime config (`FERNET_KEY`) injected via deployment environment or secret mount; loaded through `Settings` (`SecretStr`).
- **Format**: URL-safe base64 32-byte Fernet key. Generate offline/admin-side (e.g. `Fernet.generate_key()`), never commit or log.
- **Validation**: fail fast/fail safe when key is missing or invalid for any operation requiring encryption/decryption.
- **Separation**: use distinct keys per environment (dev/test/prod).

### Future rotation/migration considerations
- **Multi-key deployment (transitional)**: configure `FERNET_KEY="primary,old"` so new writes use primary while reads can decrypt old tokens.
- **Rewrap/migration**: lazily re-encrypt on update/read-modify-write flows or run a controlled batch job to `decrypt(old)->encrypt(primary)` and persist updated ciphertext (and optionally `oracle_password_key_id`).
- **Removal**: drop old key only after all relevant records are rewrapped and grace period expires.
- **Unrecoverable case**: lost key material means stored credentials cannot be decrypted; require user/admin re-entry/reset of affected target passwords.
- **Hardening (future)**: KMS/secret-manager-backed key retrieval, envelope encryption, audited key rotation procedures, restricted file/process permissions.

## Threat and operational notes
- **Missing key**: credential create/update/decrypt/test flows depending on stored secrets must fail with safe, actionable-but-non-sensitive errors; do not fall back to plaintext storage.
- **Invalid/corrupted ciphertext or wrong key**: treat as decryption failure (`InvalidToken` mapped), prompt operator to verify key config/rotation state or re-enter credentials.
- **No plaintext leakage**: never log passwords, Fernet keys, tokens/ciphertext, or secret-bearing connection strings; sanitize API responses and error details.
- **Clock/TTL**: MVP does not use decrypt TTL; if TTL is introduced later, account for clock skew.
- **At-rest scope**: Fernet protects stored secret values in DB; it does not replace transport security (TLS), access control, auditing, or OS-level protections.
- **Backups**: DB backups will contain ciphertext; protect backups and key material independently.

## Validation (MVP foundation)
- **Round-trip checks** (unit/integration when test harness is available): `encrypt_text -> decrypt_to_text` returns original value for configured key.
- **Rotation-mode check**: token encrypted with old key decrypts when key list includes old key; new encryptions use primary.
- **Failure checks**: missing key, invalid key format, tampered/foreign ciphertext raise safe errors without leaking secrets.
- **Repository integration check**: create/update target with plaintext password stores BLOB ciphertext and response-safe projections omit secret fields.

## Notes
- External guidance consulted during implementation planning: `cryptography` Fernet official docs (key handling, MultiFernet rotation, InvalidToken behavior) and project security standards.
- Current runtime validation in this environment may be limited if backend dependencies (e.g. `cryptography`, `duckdb`) are not installed; code-level and compile checks should still be performed.
