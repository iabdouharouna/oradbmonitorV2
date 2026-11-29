"""Logging/archiving/redo collector (read-only, bounded)."""

from __future__ import annotations

import time
from typing import Any

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


def _float_or_none(value: object) -> float | None:
    """Coerce numeric-ish values to float; None/invalid stays None (anti-fabrication)."""
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        try:
            return float(value)
        except ValueError:
            return None
    return None


class LoggingCollector(OracleCollector):
    domain = "logging"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter()
        collected_at = self.now()
        if not context.password:
            return CollectorResult(
                domain="logging", status="failed", collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Mot de passe cible indisponible pour la collecte.", payload={},
                error_code="missing_password", error_message="Aucun mot de passe disponible pour exécuter la collecte.",
            )

        conn = None
        warnings: list[dict[str, str]] = []
        try:
            conn = open_connection(context, self._connection_service)

            def qone(name: str, sql: str):
                try:
                    return fetch_one(conn, sql)
                except Exception as exc:
                    code, msg = safe_error(exc)
                    warnings.append({"metric": name, "code": code, "message": msg})
                    return None

            def qall(name: str, sql: str, max_rows: int = 100):
                try:
                    return fetch_all(conn, sql, max_rows=max_rows)
                except Exception as exc:
                    code, msg = safe_error(exc)
                    warnings.append({"metric": name, "code": code, "message": msg})
                    return []

            db = qone("database", "SELECT log_mode, open_mode, database_role FROM v$database") or {}
            redo = qall("redo", """
                SELECT l.group#, l.thread#, l.sequence#, ROUND(l.bytes / 1024 / 1024, 2) AS size_mb,
                       l.members, l.status, l.archived, l.first_time
                FROM v$log l
                ORDER BY l.group#
            """, max_rows=50)
            for r in redo:
                if r.get("first_time") is not None:
                    r["first_time"] = str(r["first_time"])
            redo_members = qall("redo_members", "SELECT group#, member, type, status FROM v$logfile ORDER BY group#, member", max_rows=100)
            standby = qall("standby_logs", "SELECT group#, thread#, ROUND(bytes/1024/1024,2) AS size_mb, status FROM v$standby_log ORDER BY group#", max_rows=50)
            archive_dest = qall("archive_dest", """
                SELECT dest_id, dest_name, status, destination, target, schedule, binding
                FROM v$archive_dest
                WHERE destination IS NOT NULL
            """, max_rows=20)
            arch_stats = qone("archived_log_stats", """
                SELECT COUNT(*) AS archived_count,
                       ROUND(NVL(AVG(blocks * block_size) / 1024 / 1024, 0), 2) AS avg_mb,
                       ROUND(NVL(SUM(blocks * block_size) / 1024 / 1024 / 1024, 0), 2) AS total_gb,
                       MAX(completion_time) AS last_completion_time
                FROM v$archived_log
                WHERE deleted = 'NO' AND name IS NOT NULL
            """) or {}
            if arch_stats.get("last_completion_time") is not None:
                arch_stats["last_completion_time"] = str(arch_stats["last_completion_time"])
            switches_24h = qone("log_switches_24h", """
                SELECT COUNT(*) AS switches_24h
                FROM v$log_history
                WHERE first_time > SYSDATE - 1
            """) or {}
            fra = qone("fra", """
                SELECT name, ROUND(space_limit / 1024 / 1024 / 1024, 2) AS limit_gb,
                       ROUND(space_used / 1024 / 1024 / 1024, 2) AS used_gb,
                       ROUND(space_reclaimable / 1024 / 1024 / 1024, 2) AS reclaimable_gb,
                       ROUND((space_used - space_reclaimable) / NULLIF(space_limit, 0) * 100, 2) AS used_pct
                FROM v$recovery_file_dest
            """) or {}

            def qone_p(name: str, sql: str, params: dict[str, Any]):
                try:
                    return fetch_one(conn, sql, params)
                except Exception as exc:
                    code, msg = safe_error(exc)
                    warnings.append({"metric": name, "code": code, "message": msg})
                    return None

            def qall_p(name: str, sql: str, params: dict[str, Any], max_rows: int = 100):
                try:
                    return fetch_all(conn, sql, params, max_rows=max_rows)
                except Exception as exc:
                    code, msg = safe_error(exc)
                    warnings.append({"metric": name, "code": code, "message": msg})
                    return []

            # UNDO (KPI « Rétention UNDO » + onglet Configuration UNDO).
            undo: dict[str, Any] | None = None
            undo_param = qone("undo_retention", """
                SELECT TO_NUMBER(value) AS retention_seconds
                FROM v$parameter WHERE name = 'undo_retention'
            """)
            undo_ts = qone("undo_tablespace", """
                SELECT df.tablespace_name,
                       COUNT(*) AS file_count,
                       ROUND(SUM(df.bytes) / 1048576, 2) AS total_mb,
                       ROUND(SUM(DECODE(df.autoextensible, 'YES', df.maxbytes, df.bytes)) / 1048576, 2) AS max_mb,
                       MAX(DECODE(df.autoextensible, 'YES', 1, 0)) AS autoextend
                FROM dba_data_files df
                JOIN dba_tablespaces ts
                  ON ts.tablespace_name = df.tablespace_name AND ts.contents = 'UNDO'
                GROUP BY df.tablespace_name
            """)
            if undo_param and undo_ts:
                ts_name = undo_ts.get("tablespace_name")
                params_ts = {"ts": ts_name}
                extents = qone_p("undo_extents", """
                    SELECT ROUND(NVL(SUM(bytes), 0) / 1048576, 2) AS used_mb
                    FROM dba_undo_extents WHERE tablespace_name = :ts
                """, params_ts) if ts_name else None
                seg = qone_p("undo_segments", """
                    SELECT COUNT(*) AS active_segments
                    FROM dba_segments WHERE tablespace_name = :ts
                """, params_ts) if ts_name else None
                mgmt = qone("undo_management", """
                    SELECT value AS management
                    FROM v$parameter WHERE name = 'undo_management'
                """)
                ssold = qone("undo_ora01555_24h", """
                    SELECT NVL(SUM(ssolderrcnt), 0) AS ssolderrcnt_24h,
                           NVL(MAX(maxquerylen), 0) AS max_query_seconds
                    FROM v$undostat WHERE begin_time > SYSDATE - 1
                """)
                sat = qone("undo_ora30036_24h", """
                    SELECT COUNT(*) AS ora30036_24h
                    FROM v$diag_alert_ext
                    WHERE message_text LIKE '%ORA-30036%'
                      AND originating_timestamp > SYSTIMESTAMP - INTERVAL '1' DAY
                """)
                files = qall_p("undo_files", """
                    SELECT file_name, ROUND(bytes / 1048576, 2) AS size_mb,
                           autoextensible, ROUND(maxbytes / 1048576, 2) AS max_mb
                    FROM dba_data_files WHERE tablespace_name = :ts
                """, params_ts) if ts_name else []
                total_mb = _float_or_none(undo_ts.get("total_mb"))
                used_mb = _float_or_none((extents or {}).get("used_mb"))
                undo = {
                    "retention_seconds": int(_float_or_none(undo_param.get("retention_seconds")) or 0),
                    "tablespace": ts_name,
                    "management": (mgmt or {}).get("management"),
                    "file_count": int(_float_or_none(undo_ts.get("file_count")) or 0),
                    "total_mb": total_mb,
                    "max_mb": _float_or_none(undo_ts.get("max_mb")),
                    "used_mb": used_mb,
                    "used_pct": round(used_mb / total_mb * 100, 2) if total_mb and used_mb is not None else None,
                    "autoextend": bool(_float_or_none(undo_ts.get("autoextend"))),
                    "active_segments": int(_float_or_none((seg or {}).get("active_segments")) or 0),
                    "ssolderrcnt_24h": int(_float_or_none((ssold or {}).get("ssolderrcnt_24h")) or 0),
                    "max_query_seconds": int(_float_or_none((ssold or {}).get("max_query_seconds")) or 0),
                    "ora30036_24h": int(_float_or_none((sat or {}).get("ora30036_24h")) or 0) if sat else None,
                    "files": files or [],
                }

            payload = {
                "database": db,
                "redo": redo,
                "redo_members": redo_members,
                "standby_logs": standby,
                "archive_destinations": archive_dest,
                "archived_log_stats": arch_stats,
                "switches_24h": int(switches_24h.get("switches_24h") or 0),
                "fra": fra,
                "undo": undo,
                "warnings": warnings,
            }
            status = "success" if not warnings else "partial"
            summary = "Journalisation collectée." if not warnings else f"Journalisation collectée partiellement ({len(warnings)} métrique(s) indisponible(s))."
            return CollectorResult(
                domain="logging", status=status, collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary=summary, payload=payload,
            )
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(
                domain="logging", status="failed", collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Échec collecte journalisation.", payload={"warnings": warnings},
                error_code=code, error_message=msg,
            )
        finally:
            try:
                conn and conn.close()
            except Exception:
                pass
