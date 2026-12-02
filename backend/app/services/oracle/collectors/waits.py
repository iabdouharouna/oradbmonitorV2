"""Wait events collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class WaitsCollector(OracleCollector):
    domain = "waits"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter(); collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="waits", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible pour exécuter la collecte.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            classes = fetch_all(conn, """
                SELECT wait_class,
                       ROUND(time_waited / 100, 2) AS time_waited_s,
                       total_waits
                FROM v$system_wait_class
                WHERE wait_class <> 'Idle'
                ORDER BY time_waited DESC
            """, max_rows=50)
            events = fetch_all(conn, """
                SELECT event, wait_class, total_waits,
                       ROUND(time_waited_micro / 1000000, 2) AS time_waited_s,
                       ROUND(average_wait / 100, 4) AS avg_wait_ms
                FROM v$system_event
                WHERE wait_class <> 'Idle'
                ORDER BY time_waited_micro DESC
                FETCH FIRST 50 ROWS ONLY
            """, max_rows=50)
            # Weighted average I/O latency (ms) over User I/O + System I/O —
            # barème Deynao « Latence I/O » (règle des 10 ms).
            io_row = fetch_one(conn, """
                SELECT ROUND(
                         SUM(time_waited_micro) / NULLIF(SUM(total_waits), 0) / 1000, 4
                       ) AS io_latency_ms
                FROM v$system_event
                WHERE wait_class IN ('User I/O', 'System I/O')
            """) or {}
            io_latency_ms = io_row.get("io_latency_ms")
            uptime = fetch_one(conn, "SELECT (SYSDATE - startup_time) * 86400 AS uptime_s FROM v$instance") or {}
            # USER sessions currently waiting on a non-idle event (live tab + KPI).
            current = fetch_all(conn, """
                SELECT s.sid, s.serial# AS serial, s.username, s.status,
                       s.event, s.wait_class, s.seconds_in_wait,
                       s.program, s.module, s.sql_id, s.machine
                FROM v$session s
                WHERE s.type = 'USER' AND s.wait_class <> 'Idle'
                ORDER BY s.seconds_in_wait DESC NULLS LAST
            """, max_rows=100)
            return CollectorResult(
                domain="waits", status="success", collected_at=collected_at,
                duration_ms=int((time.perf_counter()-started)*1000),
                summary="Attentes collectées.",
                payload={
                    "wait_classes": classes,
                    "top_events": events,
                    "io_latency_ms": float(io_latency_ms) if io_latency_ms is not None else None,
                    "current_waits": current,
                    "uptime_s": float(uptime["uptime_s"]) if uptime.get("uptime_s") is not None else None,
                },
            )
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="waits", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte attentes.", payload={}, error_code=code, error_message=msg)
        finally:
            try:
                conn and conn.close()
            except Exception:
                pass
