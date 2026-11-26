"""Small helpers for Oracle read-only collector queries.

Security/safety:
- Never log or return credentials.
- Use bounded timeouts and read-only queries.
- Sanitize errors; callers should not expose raw Oracle messages.
"""

from __future__ import annotations

from typing import Any

import oracledb

from app.services.oracle.connection_service import OracleConnectionService, _sanitize_error


def open_connection(context, connection_service: OracleConnectionService):
    svc = connection_service
    timeout = max(1, int(getattr(context, "timeout_seconds", 5) or 5))
    if getattr(svc, "connect_timeout_seconds", None) != timeout:
        svc = OracleConnectionService(connect_timeout_seconds=timeout, retry_count=getattr(connection_service, "retry_count", 0))
    return svc.connect(
        host=context.host,
        port=context.port,
        service_name=context.service_name,
        username=context.username,
        password=context.password or "",
        as_sysdba=getattr(context, "as_sysdba", False),
    )


def fetch_one(conn, sql: str, params: dict[str, Any] | None = None) -> dict[str, Any] | None:
    with conn.cursor() as cur:
        cur.execute(sql, params or {})
        row = cur.fetchone()
        if row is None:
            return None
        cols = [d[0].lower() for d in cur.description]
        return {c: row[i] for i, c in enumerate(cols)}


def fetch_all(conn, sql: str, params: dict[str, Any] | None = None, *, max_rows: int = 500) -> list[dict[str, Any]]:
    with conn.cursor() as cur:
        cur.execute(sql, params or {})
        rows = cur.fetchmany(max_rows + 1)
        truncated = len(rows) > max_rows
        rows = rows[:max_rows]
        cols = [d[0].lower() for d in cur.description]
        data = [{c: row[i] for i, c in enumerate(cols)} for row in rows]
        if truncated and data:
            data[-1]["_truncated"] = True
        return data


def safe_error(exc: Exception) -> tuple[str, str]:
    """Return (code, message) sanitized for API/UI."""
    raw = str(exc).upper()
    if "ORA-01031" in raw or "ORA-00942" in raw or "INSUFFICIENT PRIVILEGES" in raw:
        return "insufficient_privileges", "Privilèges insuffisants pour collecter cette métrique."
    if "ORA-00904" in raw:
        return "collector_query_incompatible", "Requête Oracle incompatible avec cette version/schéma."
    if isinstance(exc, oracledb.Error):
        message, code = _sanitize_error(exc)
        return code, message
    return "collector_query_failed", "Erreur lors de la collecte Oracle."
