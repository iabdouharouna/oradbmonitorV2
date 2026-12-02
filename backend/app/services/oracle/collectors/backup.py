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
            # Barème Deynao (maquette11 view13) : RTO/ARCH/RPO/FRA/AUTOBACKUP/espace.
            last_complete = fetch_one(conn, """
                SELECT MAX(end_time) AS last_complete
                FROM v$rman_backup_job_details
                WHERE status = 'COMPLETED' AND input_type = 'DB FULL'
            """) or {}
            if last_complete.get('last_complete') is not None:
                last_complete['last_complete'] = str(last_complete['last_complete'])
            last_archive = fetch_one(conn, """
                SELECT MAX(completion_time) AS last_archive
                FROM v$archived_log WHERE completion_time IS NOT NULL
            """) or {}
            if last_archive.get('last_archive') is not None:
                last_archive['last_archive'] = str(last_archive['last_archive'])
            last_arch_bkp = fetch_one(conn, """
                SELECT MAX(end_time) AS last_archivelog_backup, COUNT(*) AS archivelog_jobs_count
                FROM v$rman_backup_job_details
                WHERE status='COMPLETED' AND input_type LIKE 'ARCHIVELOG%'
            """) or {}
            if last_arch_bkp.get('last_archivelog_backup') is not None:
                last_arch_bkp['last_archivelog_backup'] = str(last_arch_bkp['last_archivelog_backup'])
            log_mode = fetch_one(conn, "SELECT log_mode FROM v$database") or {}
            fra = fetch_one(conn, """
                SELECT name,
                       ROUND(space_limit / 1048576, 2) AS limit_mb,
                       ROUND(space_used / 1048576, 2) AS used_mb,
                       ROUND(space_used / NULLIF(space_limit, 0) * 100, 2) AS used_pct
                FROM v$recovery_file_dest
            """) or {}
            dest = fetch_one(conn, """
                SELECT COUNT(*) AS n FROM v$archive_dest
                WHERE status = 'VALID' AND destination IS NOT NULL
            """) or {}
            auto = fetch_one(conn, """
                SELECT value FROM v$rman_configuration
                WHERE name = 'CONTROLFILE AUTOBACKUP'
            """) or {}
            return CollectorResult(domain="backup", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Sauvegardes RMAN collectées.",
                                   payload={
                                       "last_success": last_ok.get('last_success'),
                                       "jobs": jobs,
                                       "last_complete": last_complete.get('last_complete'),
                                       "last_archive": last_archive.get('last_archive'),
                                       "last_archivelog_backup": last_arch_bkp.get('last_archivelog_backup'),
                                       "archivelog_backup_count": int(last_arch_bkp.get('archivelog_jobs_count') or 0),
                                       "log_mode": log_mode.get('log_mode'),
                                       "fra": fra,
                                       "has_dest": int(dest.get('n') or 0) > 0,
                                       "autobackup_on": str(auto.get('value') or '').upper() == 'ON',
                                   })
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="backup", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte sauvegardes.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
