"""Repository for application users and auth metadata."""

from __future__ import annotations

from typing import Any

from app.repositories.base import BaseRepository


class UsersRepository(BaseRepository):
    """DuckDB-backed CRUD/query operations for app users.

    Stores password hashes only; never stores plaintext passwords.
    """

    _COLUMNS = (
        "id",
        "username",
        "password_hash",
        "role",
        "is_active",
        "locale",
        "created_at",
        "updated_at",
        "last_login_at",
        "password_changed_at",
    )

    def create(self, user: dict[str, Any]) -> dict[str, Any] | None:
        self.execute(
            """
            INSERT INTO app_users (
                id, username, password_hash, role, is_active, locale,
                created_at, updated_at, last_login_at, password_changed_at
            ) VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP), ?, ?)
            """,
            [
                user["id"],
                user["username"],
                user["password_hash"],
                user.get("role", "reader"),
                user.get("is_active", True),
                user.get("locale"),
                user.get("created_at"),
                user.get("updated_at"),
                user.get("last_login_at"),
                user.get("password_changed_at"),
            ],
        )
        return self.get_by_id(user["id"])

    def get_by_id(self, user_id: str) -> dict[str, Any] | None:
        row = self.fetchone(
            f"SELECT {', '.join(self._COLUMNS)} FROM app_users WHERE id = ?",
            [user_id],
        )
        return self.row_to_dict(self._COLUMNS, row)

    def get_by_username(self, username: str) -> dict[str, Any] | None:
        row = self.fetchone(
            f"SELECT {', '.join(self._COLUMNS)} FROM app_users WHERE username = ?",
            [username],
        )
        return self.row_to_dict(self._COLUMNS, row)

    def list_all(self) -> list[dict[str, Any]]:
        rows = self.fetchall(
            f"SELECT {', '.join(self._COLUMNS)} FROM app_users ORDER BY created_at ASC, username ASC"
        )
        return self.rows_to_dicts(self._COLUMNS, rows)

    def update_status(self, user_id: str, is_active: bool) -> None:
        self.execute(
            "UPDATE app_users SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [is_active, user_id],
        )

    def update_role(self, user_id: str, role: str) -> None:
        self.execute(
            "UPDATE app_users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [role, user_id],
        )

    def update_password_hash(self, user_id: str, password_hash: str) -> None:
        self.execute(
            """
            UPDATE app_users
            SET password_hash = ?, password_changed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            [password_hash, user_id],
        )

    def update_locale(self, user_id: str, locale: str | None) -> None:
        self.execute(
            "UPDATE app_users SET locale = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [locale, user_id],
        )

    def touch_last_login(self, user_id: str) -> None:
        self.execute(
            "UPDATE app_users SET last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [user_id],
        )

    def delete(self, user_id: str) -> None:
        self.execute("DELETE FROM app_users WHERE id = ?", [user_id])
