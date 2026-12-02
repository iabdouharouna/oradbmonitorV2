"""Schema objects collector (read-only, lightweight summary)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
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
            appl_owner_filter = ("owner NOT IN ('SYS','SYSTEM','DBSNMP','OUTLN','APPQOSSYS','AUDSYS',"
                                "'CTXSYS','DVSYS','GSMADMIN_INTERNAL','LBACSYS','MDSYS','OJVMSYS',"
                                "'OLAPSYS','ORDDATA','ORDSYS','WMSYS','XDB')")
            # KPI hero counts (total + applicatifs par type).
            object_counts = fetch_all(conn, f"""
                SELECT object_type,
                       COUNT(*) AS total,
                       SUM(CASE WHEN {appl_owner_filter} THEN 1 ELSE 0 END) AS appl
                FROM dba_objects
                GROUP BY object_type
                ORDER BY COUNT(*) DESC
            """, max_rows=50)
            schemas = fetch_one(conn, """
                SELECT SUM(CASE WHEN oracle_maintained = 'N' THEN 1 ELSE 0 END) AS user_schemas,
                       SUM(CASE WHEN oracle_maintained = 'Y' THEN 1 ELSE 0 END) AS system_schemas
                FROM dba_users
            """) or {}
            # Barème « Tables » : tables sans statistiques (jamais analysées).
            tables_stats = fetch_one(conn, """
                SELECT COUNT(*) AS total,
                       SUM(CASE WHEN last_analyzed IS NULL THEN 1 ELSE 0 END) AS no_stats
                FROM dba_tables
            """) or {}
            # Barème « Index » : statuts UNUSABLE / INVALID.
            indexes_status = fetch_one(conn, """
                SELECT COUNT(*) AS total,
                       SUM(CASE WHEN status = 'UNUSABLE' THEN 1 ELSE 0 END) AS unusable,
                       SUM(CASE WHEN status = 'INVALID' THEN 1 ELSE 0 END) AS invalid,
                       SUM(CASE WHEN last_analyzed IS NULL AND status = 'VALID' THEN 1 ELSE 0 END) AS no_stats
                FROM dba_indexes
                WHERE owner NOT IN ('SYS','SYSTEM','OUTLN','DBSNMP','APPQOSSYS','AUDSYS','CTXSYS','DVSYS','GSMADMIN_INTERNAL','LBACSYS','MDSYS','OJVMSYS','OLAPSYS','ORDDATA','ORDSYS','WMSYS','XDB')
            """) or {}
            # Barème « Statistiques » : tables appli. avec données, stats >90 jours.
            stats_obsolete = fetch_one(conn, f"""
                SELECT COUNT(*) AS total,
                       SUM(CASE WHEN last_analyzed < SYSDATE - 90 THEN 1 ELSE 0 END) AS obsolete
                FROM dba_tables
                WHERE {appl_owner_filter} AND NVL(num_rows, 0) > 0
            """) or {}
            return CollectorResult(domain="objects", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Objets schéma collectés.",
                                   payload={
                                       "summary": summary,
                                       "invalid_objects": invalid,
                                       "object_counts": object_counts,
                                       "schemas": {k: int(v or 0) for k, v in schemas.items()},
                                       "tables_stats": {k: int(v or 0) for k, v in tables_stats.items()},
                                       "indexes_status": {k: int(v or 0) for k, v in indexes_status.items()},
                                       "stats_obsolete": {k: int(v or 0) for k, v in stats_obsolete.items()},
                                   })
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="objects", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte objets.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
