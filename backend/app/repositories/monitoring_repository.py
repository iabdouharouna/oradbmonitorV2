"""Monitoring persistence repository adapter (subtask 11 deliverable).

Builds on the existing `MonitoringSnapshotsRepository` foundation and adds
query helpers needed for on-demand collection/latest-state retrieval APIs.
"""

from __future__ import annotations

from typing import Any

from app.repositories.monitoring import MonitoringSnapshotsRepository


class MonitoringRepository(MonitoringSnapshotsRepository):
    """Extended monitoring snapshots repository."""

    def get_latest_by_target(self, target_id: str) -> dict[str, Any] | None:
        rows = self.fetchall(
            f"""
            SELECT {', '.join(self._COLUMNS)}
            FROM monitoring_snapshots
            WHERE target_id = ?
            ORDER BY collected_at DESC, created_at DESC
            LIMIT 1
            """,
            [target_id],
        )
        if not rows:
            return None
        return self.row_to_dict(self._COLUMNS, rows[0])

    def list_latest_by_targets(self, target_ids: list[str] | None = None) -> list[dict[str, Any]]:
        """Return latest snapshot per target.

        If `target_ids` is provided, restrict to those targets. Uses a simple
        approach compatible with the MVP foundation (small cardinality expected).
        """
        if target_ids is not None:
            latest: list[dict[str, Any]] = []
            for target_id in target_ids:
                row = self.get_latest_by_target(target_id)
                if row:
                    latest.append(row)
            return latest

        # Latest per target across all snapshots.
        rows = self.fetchall(
            f"""
            SELECT {', '.join(self._COLUMNS)}
            FROM monitoring_snapshots
            QUALIFY ROW_NUMBER() OVER (
                PARTITION BY target_id
                ORDER BY collected_at DESC, created_at DESC
            ) = 1
            ORDER BY collected_at DESC
            """
        )
        return self.rows_to_dicts(self._COLUMNS, rows)


__all__ = ["MonitoringRepository", "MonitoringSnapshotsRepository"]
