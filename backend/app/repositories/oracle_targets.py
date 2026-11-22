"""Repository for Oracle target inventory records."""

from __future__ import annotations

from typing import Any

from app.repositories.base import BaseRepository


class OracleTargetsRepository(BaseRepository):
    """CRUD/query operations for oracle_targets.

    Security: stores encrypted Oracle credentials only (`oracle_password_ciphertext`
    as BLOB). Plaintext credentials must never be passed for persistence.
    """

    _COLUMNS = (
        "id",
        "name",
        "host_ip",
        "port",
        "service_name",
        "oracle_username",
        "oracle_password_ciphertext",
        "oracle_password_key_id",
        "environment",
        "description",
        "status",
        "last_test_status",
        "last_tested_at",
        "last_test_error",
        "created_at",
        "updated_at",
    )

    def create(self, target: dict[str, Any]) -> dict[str, Any] | None:
        self.execute(
            """
            INSERT INTO oracle_targets (
                id, name, host_ip, port, service_name, oracle_username,
                oracle_password_ciphertext, oracle_password_key_id, environment, description,
                status, last_test_status, last_tested_at, last_test_error,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))
            """,
            [
                target["id"],
                target["name"],
                target["host_ip"],
                int(target["port"]),
                target["service_name"],
                target["oracle_username"],
                target.get("oracle_password_ciphertext"),
                target.get("oracle_password_key_id"),
                target.get("environment"),
                target.get("description"),
                target.get("status", "unknown"),
                target.get("last_test_status"),
                target.get("last_tested_at"),
                target.get("last_test_error"),
                target.get("created_at"),
                target.get("updated_at"),
            ],
        )
        return self.get_by_id(target["id"])

    def get_by_id(self, target_id: str) -> dict[str, Any] | None:
        row = self.fetchone(
            f"SELECT {', '.join(self._COLUMNS)} FROM oracle_targets WHERE id = ?",
            [target_id],
        )
        return self.row_to_dict(self._COLUMNS, row)

    def list_all(self) -> list[dict[str, Any]]:
        rows = self.fetchall(
            f"SELECT {', '.join(self._COLUMNS)} FROM oracle_targets ORDER BY created_at ASC, name ASC"
        )
        return self.rows_to_dicts(self._COLUMNS, rows)

    def update(self, target_id: str, updates: dict[str, Any]) -> dict[str, Any] | None:
        allowed = {
            "name",
            "host_ip",
            "port",
            "service_name",
            "oracle_username",
            "oracle_password_ciphertext",
            "oracle_password_key_id",
            "environment",
            "description",
            "status",
            "last_test_status",
            "last_tested_at",
            "last_test_error",
        }
        fields = [k for k in updates.keys() if k in allowed]
        if not fields:
            return self.get_by_id(target_id)
        set_clause = ", ".join([f"{f} = ?" for f in fields] + ["updated_at = CURRENT_TIMESTAMP"])
        params = [updates[f] for f in fields] + [target_id]
        self.execute(f"UPDATE oracle_targets SET {set_clause} WHERE id = ?", params)
        return self.get_by_id(target_id)

    def update_test_result(
        self,
        target_id: str,
        *,
        status: str,
        last_test_status: str | None = None,
        last_test_error: str | None = None,
    ) -> None:
        self.execute(
            """
            UPDATE oracle_targets
            SET status = ?,
                last_test_status = ?,
                last_tested_at = CURRENT_TIMESTAMP,
                last_test_error = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            [status, last_test_status, last_test_error, target_id],
        )

    def delete(self, target_id: str) -> None:
        self.execute("DELETE FROM oracle_targets WHERE id = ?", [target_id])
