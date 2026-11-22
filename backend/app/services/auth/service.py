"""Authentication service for MVP login/JWT and bootstrap admin handling.

Responsibilities:
- Authenticate app users against DuckDB-stored password hashes.
- Issue JWT access tokens using core security utilities.
- Resolve current user identity from token subject.
- Provide minimal bootstrap/admin provisioning helper from configured settings.

Security:
- Never log plaintext passwords, password hashes, or JWT secrets/tokens.
- Store only password hashes in persistence.
"""

from __future__ import annotations

import uuid
from typing import Any

import duckdb

from app.core.config import Settings, get_settings
from app.core.security import (
    TokenValidationError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_and_update_password,
)
from app.db.duckdb import DatabaseManager, transaction
from app.repositories.users import UsersRepository


class AuthServiceError(Exception):
    """Base authentication service error."""


class InvalidCredentialsError(AuthServiceError):
    """Raised when username/password authentication fails."""


class UserNotFoundError(AuthServiceError):
    """Raised when a referenced user cannot be found."""


class InactiveUserError(AuthServiceError):
    """Raised when an inactive user attempts to authenticate/use protected access."""


class AuthService:
    """Authentication/domain service using DuckDB repositories and security utils."""

    def __init__(self, db_manager: DatabaseManager, settings: Settings | None = None) -> None:
        self._db_manager = db_manager
        self._settings = settings or get_settings()

    @property
    def settings(self) -> Settings:
        return self._settings

    @staticmethod
    def to_user_summary(record: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": record.get("id"),
            "username": record.get("username"),
            "display_name": record.get("display_name") or record.get("username"),
            "role": record.get("role") or "reader",
            "is_active": bool(record.get("is_active", True)),
            "locale": record.get("locale"),
        }

    @staticmethod
    def to_auth_user(record: dict[str, Any]) -> dict[str, Any]:
        data = AuthService.to_user_summary(record)
        data.update(
            {
                "last_login_at": record.get("last_login_at"),
                "created_at": record.get("created_at"),
                "updated_at": record.get("updated_at"),
            }
        )
        return data

    def _authenticate_in_cursor(self, cursor: duckdb.DuckDBPyConnection, username: str, password: str) -> dict[str, Any]:
        repo = UsersRepository(cursor)
        user = repo.get_by_username(username.strip())
        if not user:
            raise InvalidCredentialsError("Invalid username or password.")

        password_hash = user.get("password_hash") or ""
        ok, new_hash = verify_and_update_password(password, password_hash)
        if not ok:
            raise InvalidCredentialsError("Invalid username or password.")
        if not bool(user.get("is_active", False)):
            raise InactiveUserError("User account is inactive.")

        if new_hash:
            repo.update_password_hash(user["id"], new_hash)
        repo.touch_last_login(user["id"])
        refreshed = repo.get_by_id(user["id"]) or user
        return refreshed

    def authenticate(self, username: str, password: str) -> dict[str, Any]:
        if not username or not password:
            raise InvalidCredentialsError("Invalid username or password.")
        with self._db_manager.cursor() as cursor:
            with transaction(cursor):
                return self._authenticate_in_cursor(cursor, username, password)

    def issue_access_token(self, user: dict[str, Any]) -> str:
        subject = str(user.get("id") or user.get("username") or "").strip()
        if not subject:
            raise AuthServiceError("Cannot issue token without user subject.")
        additional_claims = {
            "username": user.get("username"),
            "role": user.get("role"),
        }
        return create_access_token(subject, settings=self._settings, additional_claims=additional_claims)

    def login(self, username: str, password: str) -> tuple[str, dict[str, Any], int]:
        user = self.authenticate(username, password)
        token = self.issue_access_token(user)
        expires_in = int(self._settings.jwt_access_token_expire_minutes) * 60
        return token, self.to_user_summary(user), expires_in

    def get_user_by_token_subject(self, token: str) -> dict[str, Any]:
        try:
            payload = decode_access_token(token, settings=self._settings)
        except TokenValidationError as exc:
            raise InvalidCredentialsError("Invalid or expired access token.") from exc

        subject = str(payload.get("sub") or "").strip()
        if not subject:
            raise InvalidCredentialsError("Invalid access token subject.")

        with self._db_manager.cursor() as cursor:
            repo = UsersRepository(cursor)
            user = repo.get_by_id(subject)
            if not user:
                # Fallback for tokens issued with username subject in future variants.
                user = repo.get_by_username(subject)
            if not user:
                raise UserNotFoundError("Authenticated user not found.")
            if not bool(user.get("is_active", False)):
                raise InactiveUserError("User account is inactive.")
            return self.to_auth_user(user)

    def ensure_bootstrap_admin(self) -> dict[str, Any] | None:
        """Create an initial admin user from settings if no users exist.

        Intended for MVP/bootstrap environments. Safe to call repeatedly.
        Returns created user record or None if bootstrap not needed/possible.
        """
        username = (self._settings.initial_admin_username or "").strip()
        password_secret = self._settings.initial_admin_password
        password = password_secret.get_secret_value() if hasattr(password_secret, "get_secret_value") else str(password_secret)
        if not username or not password:
            return None

        with self._db_manager.cursor() as cursor:
            repo = UsersRepository(cursor)
            existing = repo.list_all()
            if existing:
                return None
            with transaction(cursor):
                # Re-check under transaction boundary (same cursor scope) before create.
                if repo.list_all():
                    return None
                record = {
                    "id": str(uuid.uuid4()),
                    "username": username,
                    "password_hash": hash_password(password),
                    "role": "admin",
                    "is_active": True,
                    "locale": "fr",
                }
                return repo.create(record)

    @staticmethod
    def extract_bearer_token(authorization_header: str | None) -> str | None:
        if not authorization_header:
            return None
        parts = authorization_header.strip().split(" ", 1)
        if len(parts) != 2:
            return None
        scheme, token = parts[0].lower(), parts[1].strip()
        if scheme != "bearer" or not token:
            return None
        return token
