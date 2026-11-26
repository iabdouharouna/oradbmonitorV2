"""Diagnostic alert collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class AlertsCollector(OracleCollector):
    domain = "alerts"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter(); collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="alerts", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            rows = fetch_all(conn, """
                SELECT TO_CHAR(originating_timestamp,'YYYY-MM-DD HH24:MI:SS') AS originating_timestamp,
                       message_type, message_level, host_id, host_address, message_text, component_id
                FROM v$diag_alert_ext
                WHERE originating_timestamp >= SYSDATE - 1
                ORDER BY originating_timestamp DESC
            """, max_rows=100)
            return CollectorResult(domain="alerts", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Alertes diagnostic collectées.",
                                   payload={"window_hours": 24, "alerts": rows})
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="alerts", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte alertes.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
