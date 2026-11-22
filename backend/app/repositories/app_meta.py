"""Repository for application metadata stored in app_meta."""

from __future__ import annotations

from typing import Any

from app.repositories.base import BaseRepository


class AppMetaRepository(BaseRepository):
    """CRUD/query operations for the app_meta key-value table."""

    def get(self, key: str) -> str | None:
        row = self.fetchone("SELECT value FROM app_meta WHERE key = ?", [key])
        return str(row[0]) if row and row[0] is not None else None

    def set(self, key: str, value: str | None) -> None:
        self.execute(
            """
            INSERT INTO app_meta (key, value, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                updated_at = CURRENT_TIMESTAMP
            """,
            [key, value],
        )

    def list_all(self) -> list[dict[str, Any]]:
        rows = self.fetchall(
            "SELECT key, value, updated_at FROM app_meta ORDER BY key"
        )
        return self.rows_to_dicts(["key", "value", "updated_at"], rows)
