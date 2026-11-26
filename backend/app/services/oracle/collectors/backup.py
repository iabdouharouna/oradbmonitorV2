"""Backup/RMAN collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class BackupCollector(OracleCollector):
    domain = "backup"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter(); collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="backup", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            jobs = fetch_all(conn, """
                SELECT session_key, input_type, status,
                       TO_CHAR(start_time,'YYYY-MM-DD HH24:MI:SS') AS start_time,
                       TO_CHAR(end_time,'YYYY-MM-DD HH24:MI:SS') AS end_time,
                       ROUND(elapsed_seconds/60,2) AS elapsed_min,
                       ROUND(input_bytes/1024/1024/1024,2) AS input_gb,
                       ROUND(output_bytes/1024/1024/1024,2) AS output_gb
                FROM v$rman_backup_job_details
                ORDER BY start_time DESC
            """, max_rows=30)
            last_ok = fetch_one(conn, """
                SELECT MAX(end_time) AS last_success
                FROM v$rman_backup_job_details
                WHERE status='COMPLETED'
            """) or {}
            if last_ok.get('last_success') is not None:
                last_ok['last_success'] = str(last_ok['last_success'])
            return CollectorResult(domain="backup", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Sauvegardes RMAN collectées.",
                                   payload={"last_success": last_ok.get('last_success'), "jobs": jobs})
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="backup", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte sauvegardes.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
