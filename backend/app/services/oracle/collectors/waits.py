"""Wait events collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, open_connection, safe_error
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
            return CollectorResult(
                domain="waits", status="success", collected_at=collected_at,
                duration_ms=int((time.perf_counter()-started)*1000),
                summary="Attentes collectées.",
                payload={"wait_classes": classes, "top_events": events},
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
