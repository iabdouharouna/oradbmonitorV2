"""Sessions/processes collector (read-only, bounded)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class SessionsCollector(OracleCollector):
    domain = "sessions"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter()
        collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="sessions", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible pour exécuter la collecte.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            summary = fetch_one(conn, """
                SELECT COUNT(CASE WHEN type='USER' THEN 1 END) AS total_sessions,
                       COUNT(CASE WHEN type='USER' AND status='ACTIVE' THEN 1 END) AS active_sessions,
                       COUNT(CASE WHEN type='USER' AND status='INACTIVE' THEN 1 END) AS inactive_sessions,
                       COUNT(CASE WHEN type='BACKGROUND' THEN 1 END) AS background_sessions,
                       COUNT(CASE WHEN type='USER' AND blocking_session IS NOT NULL THEN 1 END) AS blocked_sessions
                FROM v$session
            """) or {}
            params = fetch_one(conn, """
                SELECT
                    MAX(CASE WHEN name = 'sessions' THEN TO_NUMBER(value) END) AS max_sessions,
                    MAX(CASE WHEN name = 'processes' THEN TO_NUMBER(value) END) AS max_processes,
                    MAX(CASE WHEN name = 'pga_aggregate_target' THEN TO_NUMBER(value) END) AS pga_aggregate_target,
                    MAX(CASE WHEN name = 'pga_aggregate_limit' THEN TO_NUMBER(value) END) AS pga_aggregate_limit
                FROM v$parameter
                WHERE name IN ('sessions', 'processes', 'pga_aggregate_target', 'pga_aggregate_limit')
            """) or {}
            if params.get("max_sessions") is not None:
                summary["max_sessions"] = params.get("max_sessions")
            if params.get("max_processes") is not None:
                summary["max_processes"] = params.get("max_processes")
            if params.get("pga_aggregate_target") is not None:
                summary["pga_aggregate_target"] = params.get("pga_aggregate_target")
            if params.get("pga_aggregate_limit") is not None:
                summary["pga_aggregate_limit"] = params.get("pga_aggregate_limit")
            active = fetch_all(conn, """
                SELECT sid, serial#, username, status, osuser, machine, program, module,
                       sql_id, event, wait_class, seconds_in_wait, logon_time
                FROM v$session
                WHERE type='USER' AND status='ACTIVE'
                ORDER BY seconds_in_wait DESC NULLS LAST
            """, max_rows=100)
            for r in active:
                if r.get("logon_time") is not None:
                    r["logon_time"] = str(r["logon_time"])
            # Background processes only (v$process.background = '1') —
            # essential five first, then name. pga_used_mem is in bytes.
            processes = fetch_all(conn, """
                SELECT p.pname AS name, p.pid, p.program,
                       ROUND(NVL(p.pga_used_mem, 0) / 1048576, 1) AS pga_used_mb
                FROM v$process p
                WHERE p.background = '1' AND p.pname IS NOT NULL
                ORDER BY CASE UPPER(p.pname)
                             WHEN 'PMON' THEN 1 WHEN 'SMON' THEN 2
                             WHEN 'LGWR' THEN 3 WHEN 'DBW0' THEN 4
                             WHEN 'CKPT' THEN 5 ELSE 6
                         END,
                         UPPER(p.pname)
            """, max_rows=200)
            return CollectorResult(
                domain="sessions", status="success", collected_at=collected_at,
                duration_ms=int((time.perf_counter()-started)*1000),
                summary="Sessions collectées.",
                payload={
                    "summary": {k: (int(v) if isinstance(v, (int,float)) else v) for k,v in summary.items()},
                    "active_sessions": active,
                    "background_processes": [
                        {
                            "name": r.get("name"),
                            "pid": int(r["pid"]) if r.get("pid") is not None else None,
                            "program": r.get("program"),
                            "pga_used_mb": float(r["pga_used_mb"]) if r.get("pga_used_mb") is not None else None,
                        }
                        for r in processes
                    ],
                },
            )
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="sessions", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte sessions.", payload={}, error_code=code, error_message=msg)
        finally:
            try:
                conn and conn.close()
            except Exception:
                pass
