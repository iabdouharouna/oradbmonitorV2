"""Sessions/processes collector (read-only, bounded)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class SessionsCollector(OracleCollector):
    domain = "sessions"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter()
        collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="sessions", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible pour exécuter la collecte.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            summary = fetch_one(conn, """
                SELECT COUNT(CASE WHEN type='USER' THEN 1 END) AS total_sessions,
                       COUNT(CASE WHEN type='USER' AND status='ACTIVE' THEN 1 END) AS active_sessions,
                       COUNT(CASE WHEN type='USER' AND status='INACTIVE' THEN 1 END) AS inactive_sessions,
                       COUNT(CASE WHEN type='BACKGROUND' THEN 1 END) AS background_sessions,
                       COUNT(CASE WHEN type='USER' AND blocking_session IS NOT NULL THEN 1 END) AS blocked_sessions
                FROM v$session
            """) or {}
            params = fetch_one(conn, """
                SELECT
                    MAX(CASE WHEN name = 'sessions' THEN TO_NUMBER(value) END) AS max_sessions,
                    MAX(CASE WHEN name = 'processes' THEN TO_NUMBER(value) END) AS max_processes
                FROM v$parameter
                WHERE name IN ('sessions', 'processes')
            """) or {}
            if params.get("max_sessions") is not None:
                summary["max_sessions"] = params.get("max_sessions")
            if params.get("max_processes") is not None:
                summary["max_processes"] = params.get("max_processes")
            active = fetch_all(conn, """
                SELECT sid, serial#, username, status, osuser, machine, program, module,
                       sql_id, event, wait_class, seconds_in_wait, logon_time
                FROM v$session
                WHERE type='USER' AND status='ACTIVE'
                ORDER BY seconds_in_wait DESC NULLS LAST
            """, max_rows=100)
            for r in active:
                if r.get("logon_time") is not None:
                    r["logon_time"] = str(r["logon_time"])
            return CollectorResult(
                domain="sessions", status="success", collected_at=collected_at,
                duration_ms=int((time.perf_counter()-started)*1000),
                summary="Sessions collectées.",
                payload={"summary": {k: (int(v) if isinstance(v, (int,float)) else v) for k,v in summary.items()}, "active_sessions": active},
            )
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="sessions", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte sessions.", payload={}, error_code=code, error_message=msg)
        finally:
            try:
                conn and conn.close()
            except Exception:
                pass
