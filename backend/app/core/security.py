"""Security utilities for password hashing and JWT token handling.

This module centralizes auth/security primitives used by the authentication
baseline. Secrets are sourced from application settings and must never be
hardcoded or logged.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import Settings, get_settings

# OAuth2 bearer token extraction for protected endpoints (login contract at /api/auth/login).
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

# Prefer a robust default with broad backend compatibility in packaged/dev envs.
# pbkdf2_sha256 avoids passlib+bcrypt backend incompatibilities seen with newer
# bcrypt wheels; bcrypt is retained for verification/upgrade of legacy hashes.
pwd_context = CryptContext(
    schemes=["pbkdf2_sha256", "bcrypt"],
    deprecated="auto",
)


class AuthSecurityError(Exception):
    """Base security/auth utility error."""


class TokenValidationError(AuthSecurityError):
    """Raised when a JWT cannot be validated."""


def get_security_settings(settings: Settings | None = None) -> Settings:
    return settings or get_settings()


def hash_password(password: str) -> str:
    """Hash a plaintext password for storage (never store plaintext)."""
    if not password:
        raise ValueError("Password must not be empty.")
    return pwd_context.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored hash."""
    if not plain_password or not password_hash:
        return False
    try:
        return bool(pwd_context.verify(plain_password, password_hash))
    except Exception:
        return False


def verify_and_update_password(plain_password: str, password_hash: str) -> tuple[bool, str | None]:
    """Verify password and return a replacement hash if policy/params changed."""
    if not plain_password or not password_hash:
        return False, None
    try:
        return pwd_context.verify_and_update(plain_password, password_hash)
    except Exception:
        return False, None


def _jwt_secret(settings: Settings) -> str:
    secret = settings.jwt_secret_key.get_secret_value() if hasattr(settings.jwt_secret_key, "get_secret_value") else str(settings.jwt_secret_key)
    secret = (secret or "").strip()
    if not secret:
        raise AuthSecurityError("JWT secret key is not configured.")
    return secret


def create_access_token(
    subject: str,
    *,
    settings: Settings | None = None,
    expires_delta: timedelta | None = None,
    additional_claims: dict[str, Any] | None = None,
) -> str:
    """Create a signed JWT access token with secure baseline claims."""
    resolved = get_security_settings(settings)
    if not subject:
        raise ValueError("Token subject must not be empty.")

    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=resolved.jwt_access_token_expire_minutes))
    claims: dict[str, Any] = {
        "sub": subject,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "token_type": "access",
    }
    if additional_claims:
        # Do not allow callers to override core claims accidentally.
        for key, value in additional_claims.items():
            if key not in claims:
                claims[key] = value

    return jwt.encode(claims, _jwt_secret(resolved), algorithm=resolved.jwt_algorithm)


def decode_access_token(token: str, *, settings: Settings | None = None) -> dict[str, Any]:
    """Decode and validate a JWT access token.

    Raises TokenValidationError for invalid/expired/malformed tokens or missing
    required claims. Callers must not log raw tokens.
    """
    resolved = get_security_settings(settings)
    if not token:
        raise TokenValidationError("Missing access token.")
    try:
        payload = jwt.decode(
            token,
            _jwt_secret(resolved),
            algorithms=[resolved.jwt_algorithm],
        )
    except JWTError as exc:
        raise TokenValidationError("Invalid or expired access token.") from exc
    except AuthSecurityError as exc:
        raise TokenValidationError(str(exc)) from exc

    sub = payload.get("sub")
    if not isinstance(sub, str) or not sub.strip():
        raise TokenValidationError("Token subject claim is missing.")
    token_type = payload.get("token_type")
    if token_type is not None and token_type != "access":
        raise TokenValidationError("Invalid token type.")
    return payload
