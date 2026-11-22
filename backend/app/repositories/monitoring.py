"""Repository for monitoring snapshot/history placeholder records."""

from __future__ import annotations

from typing import Any

from app.repositories.base import BaseRepository


class MonitoringSnapshotsRepository(BaseRepository):
    """CRUD/query operations for monitoring_snapshots placeholders."""

    _COLUMNS = (
        "id",
        "target_id",
        "source",
        "status",
        "collected_at",
        "payload_json",
        "notes",
        "created_at",
    )

    def create(self, snapshot: dict[str, Any]) -> dict[str, Any] | None:
        self.execute(
            """
            INSERT INTO monitoring_snapshots (
                id, target_id, source, status, collected_at, payload_json, notes, created_at
            ) VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?, ?, COALESCE(?, CURRENT_TIMESTAMP))
            """,
            [
                snapshot["id"],
                snapshot.get("target_id"),
                snapshot.get("source", "manual"),
                snapshot.get("status", "placeholder"),
                snapshot.get("collected_at"),
                snapshot.get("payload_json"),
                snapshot.get("notes"),
                snapshot.get("created_at"),
            ],
        )
        return self.get_by_id(snapshot["id"])

    def get_by_id(self, snapshot_id: str) -> dict[str, Any] | None:
        row = self.fetchone(
            f"SELECT {', '.join(self._COLUMNS)} FROM monitoring_snapshots WHERE id = ?",
            [snapshot_id],
        )
        return self.row_to_dict(self._COLUMNS, row)

    def list_by_target(self, target_id: str, limit: int = 100) -> list[dict[str, Any]]:
        rows = self.fetchall(
            f"""
            SELECT {', '.join(self._COLUMNS)}
            FROM monitoring_snapshots
            WHERE target_id = ?
            ORDER BY collected_at DESC
            LIMIT ?
            """,
            [target_id, limit],
        )
        return self.rows_to_dicts(self._COLUMNS, rows)

    def list_recent(self, limit: int = 100) -> list[dict[str, Any]]:
        rows = self.fetchall(
            f"SELECT {', '.join(self._COLUMNS)} FROM monitoring_snapshots ORDER BY collected_at DESC LIMIT ?",
            [limit],
        )
        return self.rows_to_dicts(self._COLUMNS, rows)
