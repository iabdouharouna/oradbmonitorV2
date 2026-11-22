"""Repository for application settings records."""

from __future__ import annotations

from typing import Any

from app.repositories.base import BaseRepository


class AppSettingsRepository(BaseRepository):
    """CRUD/query operations for app_settings.

    Sensitive values must not be stored in plaintext; callers/services should
    encrypt or reference secrets appropriately before persistence.
    """

    _COLUMNS = ("key", "value_json", "is_sensitive", "updated_by_user_id", "updated_at")

    def get(self, key: str) -> dict[str, Any] | None:
        row = self.fetchone(
            f"SELECT {', '.join(self._COLUMNS)} FROM app_settings WHERE key = ?",
            [key],
        )
        return self.row_to_dict(self._COLUMNS, row)

    def upsert(
        self,
        key: str,
        value_json: str | None,
        *,
        is_sensitive: bool = False,
        updated_by_user_id: str | None = None,
    ) -> None:
        self.execute(
            """
            INSERT INTO app_settings (key, value_json, is_sensitive, updated_by_user_id, updated_at)
            VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(key) DO UPDATE SET
                value_json = excluded.value_json,
                is_sensitive = excluded.is_sensitive,
                updated_by_user_id = excluded.updated_by_user_id,
                updated_at = CURRENT_TIMESTAMP
            """,
            [key, value_json, is_sensitive, updated_by_user_id],
        )

    def delete(self, key: str) -> None:
        self.execute("DELETE FROM app_settings WHERE key = ?", [key])

    def list_all(self) -> list[dict[str, Any]]:
        rows = self.fetchall(
            f"SELECT {', '.join(self._COLUMNS)} FROM app_settings ORDER BY key"
        )
        return self.rows_to_dicts(self._COLUMNS, rows)
