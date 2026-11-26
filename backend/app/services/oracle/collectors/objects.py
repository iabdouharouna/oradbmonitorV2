"""Schema objects collector (read-only, lightweight summary)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class ObjectsCollector(OracleCollector):
    domain = "objects"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter(); collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="objects", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            summary = fetch_all(conn, """
                SELECT owner, object_type, status, COUNT(*) AS object_count
                FROM dba_objects
                WHERE owner NOT IN ('SYS','SYSTEM','DBSNMP','OUTLN','APPQOSSYS','AUDSYS','CTXSYS','DVSYS','GSMADMIN_INTERNAL','LBACSYS','MDSYS','OJVMSYS','OLAPSYS','ORDDATA','ORDSYS','WMSYS','XDB')
                GROUP BY owner, object_type, status
                ORDER BY owner, object_type, status
            """, max_rows=300)
            invalid = fetch_all(conn, """
                SELECT owner, object_name, object_type, status,
                       TO_CHAR(last_ddl_time,'YYYY-MM-DD HH24:MI:SS') AS last_ddl_time
                FROM dba_objects
                WHERE status <> 'VALID'
                  AND owner NOT IN ('SYS','SYSTEM','DBSNMP','OUTLN','APPQOSSYS','AUDSYS','CTXSYS','DVSYS','GSMADMIN_INTERNAL','LBACSYS','MDSYS','OJVMSYS','OLAPSYS','ORDDATA','ORDSYS','WMSYS','XDB')
                ORDER BY owner, object_type, object_name
            """, max_rows=100)
            return CollectorResult(domain="objects", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Objets schéma collectés.",
                                   payload={"summary": summary, "invalid_objects": invalid})
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="objects", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte objets.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
