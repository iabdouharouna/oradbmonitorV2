"""Repositories for alerts history and alert.log analysis placeholders."""

from __future__ import annotations

from typing import Any

from app.repositories.base import BaseRepository


class AlertsHistoryRepository(BaseRepository):
    """CRUD/query operations for alerts_history records."""

    _COLUMNS = (
        "id",
        "target_id",
        "source",
        "category",
        "severity",
        "status",
        "title",
        "message",
        "details_json",
        "triggered_at",
        "resolved_at",
        "acknowledged_at",
        "created_at",
        "updated_at",
    )

    def create(self, alert: dict[str, Any]) -> dict[str, Any] | None:
        self.execute(
            """
            INSERT INTO alerts_history (
                id, target_id, source, category, severity, status, title, message, details_json,
                triggered_at, resolved_at, acknowledged_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))
            """,
            [
                alert["id"],
                alert.get("target_id"),
                alert.get("source", "manual"),
                alert.get("category"),
                alert.get("severity"),
                alert.get("status", "open"),
                alert.get("title"),
                alert.get("message"),
                alert.get("details_json"),
                alert.get("triggered_at"),
                alert.get("resolved_at"),
                alert.get("acknowledged_at"),
                alert.get("created_at"),
                alert.get("updated_at"),
            ],
        )
        return self.get_by_id(alert["id"])

    def get_by_id(self, alert_id: str) -> dict[str, Any] | None:
        row = self.fetchone(
            f"SELECT {', '.join(self._COLUMNS)} FROM alerts_history WHERE id = ?",
            [alert_id],
        )
        return self.row_to_dict(self._COLUMNS, row)

    def list_recent(self, limit: int = 100) -> list[dict[str, Any]]:
        rows = self.fetchall(
            f"SELECT {', '.join(self._COLUMNS)} FROM alerts_history ORDER BY triggered_at DESC LIMIT ?",
            [limit],
        )
        return self.rows_to_dicts(self._COLUMNS, rows)

    def update_status(self, alert_id: str, status: str) -> None:
        resolved_clause = ", resolved_at = CURRENT_TIMESTAMP" if status == "resolved" else ""
        ack_clause = ", acknowledged_at = CURRENT_TIMESTAMP" if status == "acknowledged" else ""
        self.execute(
            f"""
            UPDATE alerts_history
            SET status = ?, updated_at = CURRENT_TIMESTAMP{resolved_clause}{ack_clause}
            WHERE id = ?
            """,
            [status, alert_id],
        )


class AlertLogAnalysesRepository(BaseRepository):
    """CRUD/query operations for on-demand alert.log analysis results."""

    _COLUMNS = (
        "id",
        "target_id",
        "source_filename",
        "source_hash",
        "analysis_status",
        "summary",
        "findings_json",
        "analyzed_at",
        "created_by_user_id",
        "created_at",
    )

    def create(self, analysis: dict[str, Any]) -> dict[str, Any] | None:
        self.execute(
            """
            INSERT INTO alert_log_analyses (
                id, target_id, source_filename, source_hash, analysis_status, summary,
                findings_json, analyzed_at, created_by_user_id, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?, COALESCE(?, CURRENT_TIMESTAMP))
            """,
            [
                analysis["id"],
                analysis.get("target_id"),
                analysis.get("source_filename"),
                analysis.get("source_hash"),
                analysis.get("analysis_status", "completed"),
                analysis.get("summary"),
                analysis.get("findings_json"),
                analysis.get("analyzed_at"),
                analysis.get("created_by_user_id"),
                analysis.get("created_at"),
            ],
        )
        return self.get_by_id(analysis["id"])

    def get_by_id(self, analysis_id: str) -> dict[str, Any] | None:
        row = self.fetchone(
            f"SELECT {', '.join(self._COLUMNS)} FROM alert_log_analyses WHERE id = ?",
            [analysis_id],
        )
        return self.row_to_dict(self._COLUMNS, row)

    def list_recent(self, limit: int = 100) -> list[dict[str, Any]]:
        rows = self.fetchall(
            f"SELECT {', '.join(self._COLUMNS)} FROM alert_log_analyses ORDER BY analyzed_at DESC LIMIT ?",
            [limit],
        )
        return self.rows_to_dicts(self._COLUMNS, rows)
