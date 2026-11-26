"""License/options collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class LicensesCollector(OracleCollector):
    domain = "licenses"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter(); collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="licenses", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            features = fetch_all(conn, """
                SELECT name, currently_used, detected_usages,
                       TO_CHAR(first_usage_date,'YYYY-MM-DD HH24:MI:SS') AS first_usage_date,
                       TO_CHAR(last_usage_date,'YYYY-MM-DD HH24:MI:SS') AS last_usage_date,
                       TO_CHAR(last_sample_date,'YYYY-MM-DD HH24:MI:SS') AS last_sample_date
                FROM dba_feature_usage_statistics
                WHERE detected_usages > 0 OR currently_used = 'TRUE'
                ORDER BY currently_used DESC, detected_usages DESC, name
            """, max_rows=200)
            options = fetch_all(conn, "SELECT parameter, value FROM v$option ORDER BY parameter", max_rows=200)
            return CollectorResult(domain="licenses", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Licences/options collectées.",
                                   payload={"features": features, "options": options})
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="licenses", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte licences.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
