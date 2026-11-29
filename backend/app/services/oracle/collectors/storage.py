"""Storage/files/redo/archiving collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class StorageCollector(OracleCollector):
    domain = "storage"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter(); collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="storage", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            datafiles = fetch_all(conn, """
                SELECT file_name, tablespace_name, ROUND(bytes/1024/1024,2) AS size_mb,
                       autoextensible, status, online_status
                FROM dba_data_files ORDER BY tablespace_name, file_name
            """, max_rows=100)
            redo = fetch_all(conn, """
                SELECT l.group#, l.thread#, l.sequence#, ROUND(l.bytes/1024/1024,2) AS size_mb,
                       l.members, l.status, l.archived, lf.member AS member_path
                FROM v$log l JOIN v$logfile lf ON l.group#=lf.group#
                ORDER BY l.group#, lf.member
            """, max_rows=50)
            control = fetch_all(conn, "SELECT name, block_size, file_size_blks FROM v$controlfile", max_rows=20)
            arch = fetch_one(conn, "SELECT log_mode FROM v$database") or {}
            spfile_row = fetch_one(conn, "SELECT value AS spfile FROM v$parameter WHERE name = 'spfile'") or {}
            return CollectorResult(domain="storage", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Fichiers/stockage collectés.",
                                   payload={"database": arch, "datafiles": datafiles, "redo_logs": redo,
                                            "controlfiles": control, "spfile": spfile_row.get("spfile") or None})
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="storage", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte stockage.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
