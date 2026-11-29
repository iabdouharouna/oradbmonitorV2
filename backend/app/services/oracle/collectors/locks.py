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
            # Lock type distribution (« Distribution des types de verrous »).
            lock_types = fetch_all(conn, """
                SELECT type, COUNT(*) AS count
                FROM v$lock
                GROUP BY type
                ORDER BY COUNT(*) DESC, type
            """, max_rows=50)
            blocked = fetch_all(conn, """
                SELECT s.sid, s.serial#, s.username, s.program, s.machine,
                       s.blocking_session, s.blocking_session_status,
                       s.event, s.seconds_in_wait, s.sql_id
                FROM v$session s
                WHERE s.blocking_session IS NOT NULL
                ORDER BY s.seconds_in_wait DESC NULLS LAST
            """, max_rows=50)
            # Sessions currently waiting on a lock event (barème « Sessions en attente »).
            lock_waits = fetch_all(conn, """
                SELECT s.sid, s.serial# AS serial, s.username, s.event, s.wait_class,
                       s.seconds_in_wait, s.program, s.sql_id, s.blocking_session
                FROM v$session s
                WHERE s.type = 'USER'
                  AND (s.event LIKE 'enq: %' OR s.event = 'enqueue')
                ORDER BY s.seconds_in_wait DESC NULLS LAST
            """, max_rows=100)
            # USER sessions connected for more than1h (KPI « Sessions longues »).
            long_sessions = fetch_all(conn, """
                SELECT s.sid, s.serial# AS serial, s.username, s.program, s.machine,
                       s.status, s.event, s.sql_id, s.logon_time,
                       s.last_call_et AS duration_s
                FROM v$session s
                WHERE s.type = 'USER'
                  AND (CAST(SYSTIMESTAMP AS DATE) - CAST(s.logon_time AS DATE)) * 24 > 1
                ORDER BY s.logon_time
            """, max_rows=100)
            for r in long_sessions:
                if r.get("logon_time") is not None:
                    r["logon_time"] = str(r["logon_time"])
            # Deadlock frequency inputs (barème « Deadlocks »): total / uptime.
            dl = fetch_one(conn, """
                SELECT NVL(SUM(value), 0) AS deadlocks_total
                FROM v$sysstat WHERE name = 'enqueue deadlocks'
            """) or {}
            up = fetch_one(conn, """
                SELECT FLOOR((CAST(SYSTIMESTAMP AS DATE) - CAST(startup_time AS DATE)) * 86400) AS uptime_s
                FROM v$instance
            """) or {}
            payload = {
                "summary": {k: int(v) if isinstance(v, (int, float)) else v for k, v in summary.items()},
                "blocked_sessions": blocked,
                "lock_waits": lock_waits,
                "long_sessions": long_sessions,
                "lock_types": [
                    {"type": str(r.get("type") or ""), "count": int(r.get("count") or 0)}
                    for r in lock_types
                ],
                "deadlocks_total": int(dl.get("deadlocks_total") or 0),
                "uptime_s": int(up.get("uptime_s") or 0),
            }
            return CollectorResult(
                domain="locks", status="success", collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Verrous collectés.",
                payload=payload,
            )
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="locks", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte verrous.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
