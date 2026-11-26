"""Locks/blocking collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class LocksCollector(OracleCollector):
    domain = "locks"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter(); collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="locks", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            summary = fetch_one(conn, """
                SELECT COUNT(*) AS total_locks,
                       COUNT(CASE WHEN block=1 THEN 1 END) AS blocking_locks,
                       COUNT(DISTINCT sid) AS sessions_with_locks
                FROM v$lock
            """) or {}
            blocked = fetch_all(conn, """
                SELECT s.sid, s.serial#, s.username, s.program, s.machine,
                       s.blocking_session, s.blocking_session_status,
                       s.event, s.seconds_in_wait, s.sql_id
                FROM v$session s
                WHERE s.blocking_session IS NOT NULL
                ORDER BY s.seconds_in_wait DESC NULLS LAST
            """, max_rows=50)
            return CollectorResult(domain="locks", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Verrous collectés.",
                                   payload={"summary": {k:int(v) if isinstance(v,(int,float)) else v for k,v in summary.items()}, "blocked_sessions": blocked})
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="locks", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte verrous.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
