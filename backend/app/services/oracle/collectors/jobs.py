"""Scheduler jobs collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class JobsCollector(OracleCollector):
    domain = "jobs"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter()
        collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="jobs", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            summary = fetch_one(conn, """
                SELECT COUNT(*) AS total_jobs,
                       COUNT(CASE WHEN enabled='TRUE' THEN 1 END) AS enabled_jobs,
                       COUNT(CASE WHEN state='RUNNING' THEN 1 END) AS running_jobs,
                       COUNT(CASE WHEN state='BROKEN' THEN 1 END) AS broken_jobs,
                       COUNT(CASE WHEN state='FAILED' THEN 1 END) AS failed_jobs,
                       COUNT(CASE WHEN enabled='TRUE' AND repeat_interval IS NOT NULL THEN 1 END) AS scheduled_jobs,
                       COUNT(CASE WHEN enabled='TRUE' AND next_run_date IS NOT NULL AND next_run_date < SYSDATE
                                   AND state NOT IN ('RUNNING','SCHEDULED') THEN 1 END) AS late_jobs
                FROM dba_scheduler_jobs
                WHERE owner NOT IN ('SYS','SYSTEM','DBSNMP','OUTLN','APPQOSSYS','AUDSYS','CTXSYS','DVSYS','GSMADMIN_INTERNAL','LBACSYS','MDSYS','OJVMSYS','OLAPSYS','ORDDATA','ORDSYS','WMSYS','XDB')
            """) or {}
            # Jobs système (onglet Avancé + bannière hero « +N jobs système »).
            system_jobs = fetch_all(conn, """
                SELECT owner, job_name, job_type, enabled, state,
                       TO_CHAR(last_start_date,'YYYY-MM-DD HH24:MI:SS') AS last_start_date,
                       TO_CHAR(next_run_date,'YYYY-MM-DD HH24:MI:SS') AS next_run_date,
                       failure_count, run_count
                FROM dba_scheduler_jobs
                WHERE owner IN ('SYS','SYSTEM','DBSNMP','OUTLN','APPQOSSYS','AUDSYS','CTXSYS','DVSYS','GSMADMIN_INTERNAL','LBACSYS','MDSYS','OJVMSYS','OLAPSYS','ORDDATA','ORDSYS','WMSYS','XDB')
                ORDER BY owner, job_name
            """, max_rows=100)
            # Exécutions sur7 jours (KPI « Taux succès ») — best-effort.
            runs_7d: dict[str, int] = {"total": 0, "failed": 0}
            try:
                runs = fetch_one(conn, """
                    SELECT COUNT(*) AS total,
                           COUNT(CASE WHEN status='FAILED' THEN 1 END) AS failed
                    FROM dba_scheduler_job_run_details
                    WHERE actual_start_date > SYSDATE - 7
                """) or {}
                runs_7d = {"total": int(runs.get("total") or 0), "failed": int(runs.get("failed") or 0)}
            except Exception:
                pass
            jobs = fetch_all(conn, """
                SELECT owner, job_name, job_type, enabled, state,
                       TO_CHAR(last_start_date,'YYYY-MM-DD HH24:MI:SS') AS last_start_date,
                       TO_CHAR(next_run_date,'YYYY-MM-DD HH24:MI:SS') AS next_run_date,
                       failure_count, run_count
                FROM dba_scheduler_jobs
                WHERE owner NOT IN ('SYS','SYSTEM','DBSNMP','OUTLN','APPQOSSYS','AUDSYS','CTXSYS','DVSYS','GSMADMIN_INTERNAL','LBACSYS','MDSYS','OJVMSYS','OLAPSYS','ORDDATA','ORDSYS','WMSYS','XDB')
                ORDER BY CASE WHEN state IN ('BROKEN','FAILED') THEN 0 ELSE 1 END, owner, job_name
            """, max_rows=100)
            summary["system_jobs"] = len(system_jobs)
            return CollectorResult(domain="jobs", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Jobs scheduler collectés.",
                                   payload={"summary": {k:int(v) if isinstance(v,(int,float)) else v for k,v in summary.items()},
                                            "jobs": jobs, "system_jobs": system_jobs, "runs_7d": runs_7d})
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="jobs", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte jobs.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
