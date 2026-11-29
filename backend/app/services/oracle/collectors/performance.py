"""Performance/memory/SQL collector (read-only, bounded)."""

from __future__ import annotations

import time
from typing import Any

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


def _dedupe_sysmetric(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Keep one row per metric, preferring the shortest-interval group.

    Oracle v$sysmetric groups: 2 = 60-second (long), 3 = 15-second (short);
    short-duration variants always carry the higher group_id, so the highest
    id wins. Rows without a group_id rank lowest.
    """
    preferred: dict[str, dict[str, Any]] = {}
    for row in rows:
        name = row.get("metric_name")
        if not name:
            continue
        key = str(name)
        group_id = row.get("group_id")
        try:
            gid = int(group_id) if group_id is not None else -1
        except Exception:
            gid = -1
        current = preferred.get(key)
        current_gid = current.get("_group_id", -1) if current else -1
        if current is None or gid > current_gid:
            preferred[key] = {"metric_name": name, "value": row.get("value"), "_group_id": gid}
    return [{"metric_name": v["metric_name"], "value": v["value"]} for v in preferred.values()]


def _pick_windowed_metrics(rows: list[dict[str, Any]]) -> dict[str, float]:
    """First value per metric name from v$metric rows pre-sorted by group preference.

    Oracle group preference: 2/18 = 60-second (long), 3 = 15-second (short);
    PDB installs expose group 18 where v$sysmetric (groups 2/3) stays empty.
    """
    picked: dict[str, float] = {}
    for row in rows:
        name = str(row.get("metric_name") or "")
        value = row.get("value")
        if not name or name in picked or value is None:
            continue
        try:
            picked[name] = float(value)
        except (TypeError, ValueError):
            continue
    return picked


class PerformanceCollector(OracleCollector):
    domain = "performance"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter()
        collected_at = self.now()
        if not context.password:
            return CollectorResult(
                domain="performance", status="failed", collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Mot de passe cible indisponible pour la collecte.", payload={},
                error_code="missing_password", error_message="Aucun mot de passe disponible pour exécuter la collecte.",
            )

        conn = None
        warnings: list[dict[str, str]] = []
        try:
            conn = open_connection(context, self._connection_service)

            def qone(name: str, sql: str, params: dict[str, Any] | None = None):
                try:
                    return fetch_one(conn, sql, params)
                except Exception as exc:
                    code, msg = safe_error(exc)
                    warnings.append({"metric": name, "code": code, "message": msg})
                    return None

            def qall(name: str, sql: str, params: dict[str, Any] | None = None, max_rows: int = 50):
                try:
                    return fetch_all(conn, sql, params, max_rows=max_rows)
                except Exception as exc:
                    code, msg = safe_error(exc)
                    warnings.append({"metric": name, "code": code, "message": msg})
                    return []

            sga = qone("sga", """
                SELECT ROUND(SUM(value) / 1024 / 1024, 2) AS total_mb
                FROM v$sga
            """) or {}
            sga_free = qone("sga_free", """
                SELECT ROUND(SUM(bytes) / 1024 / 1024, 2) AS free_mb
                FROM v$sgastat WHERE name = 'free memory'
            """) or {}
            sga_params = qone("sga_params", """
                SELECT
                    MAX(CASE WHEN name = 'sga_target' THEN ROUND(TO_NUMBER(value) / 1024 / 1024, 2) END) AS target_mb,
                    MAX(CASE WHEN name = 'sga_max_size' THEN ROUND(TO_NUMBER(value) / 1024 / 1024, 2) END) AS max_mb,
                    MAX(CASE WHEN name = 'memory_target' THEN ROUND(TO_NUMBER(value) / 1024 / 1024, 2) END) AS memory_target_mb
                FROM v$parameter
                WHERE name IN ('sga_target', 'sga_max_size', 'memory_target')
            """) or {}
            sga_components = qall("sga_components", """
                SELECT component, ROUND(current_size / 1024 / 1024, 2) AS size_mb
                FROM v$sga_dynamic_components
                WHERE current_size > 0
                ORDER BY current_size DESC
            """, max_rows=30)
            pga = qone("pga", """
                SELECT
                    MAX(CASE WHEN name = 'aggregate PGA target parameter' THEN ROUND(value / 1024 / 1024, 2) END) AS target_mb,
                    MAX(CASE WHEN name = 'total PGA allocated' THEN ROUND(value / 1024 / 1024, 2) END) AS allocated_mb,
                    MAX(CASE WHEN name = 'total PGA inuse' THEN ROUND(value / 1024 / 1024, 2) END) AS inuse_mb,
                    MAX(CASE WHEN name = 'maximum PGA allocated' THEN ROUND(value / 1024 / 1024, 2) END) AS max_allocated_mb,
                    MAX(CASE WHEN name = 'total freeable PGA memory' THEN ROUND(value / 1024 / 1024, 2) END) AS freeable_mb,
                    MAX(CASE WHEN name = 'cache hit percentage' THEN ROUND(value, 2) END) AS cache_hit_pct
                FROM v$pgastat
                WHERE name IN (
                    'aggregate PGA target parameter', 'total PGA allocated', 'total PGA inuse',
                    'maximum PGA allocated', 'total freeable PGA memory', 'cache hit percentage'
                )
            """) or {}
            pga_limit = qone("pga_limit", "SELECT ROUND(value / 1024 / 1024, 2) AS limit_mb FROM v$pgastat WHERE name = 'aggregate PGA auto target'") or {}
            pga_params = qone("pga_params", """
                SELECT
                    MAX(CASE WHEN name = 'pga_aggregate_target' THEN ROUND(TO_NUMBER(value) / 1024 / 1024, 2) END) AS target_mb,
                    MAX(CASE WHEN name = 'pga_aggregate_limit' THEN ROUND(TO_NUMBER(value) / 1024 / 1024, 2) END) AS limit_mb
                FROM v$parameter
                WHERE name IN ('pga_aggregate_target', 'pga_aggregate_limit')
            """) or {}
            if (pga.get("target_mb") in (None, 0, 0.0)) and pga_params.get("target_mb") not in (None, 0, 0.0):
                pga["target_mb"] = pga_params.get("target_mb")
            if (pga_limit.get("limit_mb") in (None, 0, 0.0)) and pga_params.get("limit_mb") not in (None, 0, 0.0):
                pga_limit["limit_mb"] = pga_params.get("limit_mb")
            cpu_count = qone("cpu_count", "SELECT TO_NUMBER(value) AS value FROM v$parameter WHERE name = 'cpu_count'") or {}

            latch = qone("latch", """
                SELECT ROUND((SUM(gets) - SUM(misses)) / NULLIF(SUM(gets), 0) * 100, 2) AS hit_pct
                FROM v$latch
            """) or {}
            waitstat = qone("waitstat", """
                SELECT NVL(ROUND(
                    (SELECT NVL(SUM(time), 0) FROM v$waitstat)
                    / NULLIF((SELECT SUM(time_waited) FROM v$system_wait_class
                              WHERE wait_class <> 'Idle'), 0) * 100, 2
                ), 0) AS buffer_busy_pct
            """) or {}
            # Deynao parity: seq-read only, centiseconds rounded as displayed.
            io_latency = qone("io_latency", """
                SELECT ROUND(average_wait, 2) AS avg_latency_ms
                FROM v$system_event
                WHERE event = 'db file sequential read'
            """) or {}
            # Deynao parity: User + System I/O share of non-idle wait time.
            io_wait = qone("io_wait_pct", """
                SELECT ROUND(SUM(CASE WHEN wait_class IN ('User I/O', 'System I/O')
                                      THEN time_waited ELSE 0 END)
                             / NULLIF(SUM(time_waited), 0) * 100, 2) AS io_wait_pct
                FROM v$system_wait_class
                WHERE wait_class <> 'Idle'
            """) or {}
            memory_symptoms = qone("memory_symptoms", """
                SELECT
                    SUM(CASE WHEN message_text LIKE '%ORA-04031%' THEN 1 ELSE 0 END) AS ora_04031_count,
                    SUM(CASE WHEN message_text LIKE '%ORA-04036%' THEN 1 ELSE 0 END) AS ora_04036_count
                FROM v$diag_alert_ext
                WHERE originating_timestamp >= SYSDATE - INTERVAL '15' MINUTE
            """) or {}

            sysstat = qone("sysstat", """
                SELECT
                    SUM(CASE WHEN name = 'physical reads' THEN value ELSE 0 END) AS physical_reads,
                    SUM(CASE WHEN name = 'physical writes' THEN value ELSE 0 END) AS physical_writes,
                    SUM(CASE WHEN name IN ('db block gets', 'consistent gets') THEN value ELSE 0 END) AS logical_reads,
                    SUM(CASE WHEN name = 'parse count (total)' THEN value ELSE 0 END) AS parse_total,
                    SUM(CASE WHEN name = 'parse count (hard)' THEN value ELSE 0 END) AS parse_hard,
                    SUM(CASE WHEN name = 'execute count' THEN value ELSE 0 END) AS execute_count,
                    SUM(CASE WHEN name = 'user commits' THEN value ELSE 0 END) AS user_commits,
                    SUM(CASE WHEN name = 'user rollbacks' THEN value ELSE 0 END) AS user_rollbacks
                FROM v$sysstat
                WHERE name IN (
                    'physical reads', 'physical reads direct', 'physical reads direct temporary tablespace',
                    'physical writes', 'db block gets', 'consistent gets', 'parse count (total)', 'parse count (hard)',
                    'execute count', 'user commits', 'user rollbacks'
                )
            """) or {}

            top_segments = qall("top_segments", """
                SELECT * FROM (
                    SELECT owner,
                           object_name,
                           object_type,
                           tablespace_name,
                           SUM(CASE WHEN statistic_name = 'physical reads' THEN value ELSE 0 END) AS reads,
                           SUM(CASE WHEN statistic_name = 'physical writes' THEN value ELSE 0 END) AS writes
                    FROM v$segment_statistics
                    WHERE statistic_name IN ('physical reads', 'physical writes')
                      AND value > 0
                      AND owner NOT IN ('SYS', 'SYSTEM', 'MDSYS', 'XDB', 'CTXSYS', 'WMSYS', 'DBSNMP', 'OUTLN', 'APPQOSSYS', 'ORDDATA', 'ORDSYS')
                    GROUP BY owner, object_name, object_type, tablespace_name
                    HAVING SUM(value) > 1000
                    ORDER BY SUM(value) DESC
                ) WHERE ROWNUM <= 10
            """, max_rows=10)

            workarea = qone("workarea", """
                SELECT
                    NVL(SUM(CASE WHEN name = 'workarea executions - optimal' THEN value ELSE 0 END), 0) AS optimal,
                    NVL(SUM(CASE WHEN name = 'workarea executions - onepass' THEN value ELSE 0 END), 0) AS onepass,
                    NVL(SUM(CASE WHEN name = 'workarea executions - multipass' THEN value ELSE 0 END), 0) AS multipass
                FROM v$sysstat
                WHERE name LIKE 'workarea executions - %'
            """) or {}

            time_model = qone("time_model", """
                SELECT
                    MAX(CASE WHEN stat_name = 'DB time' THEN value END) AS db_time,
                    MAX(CASE WHEN stat_name = 'DB CPU' THEN value END) AS db_cpu
                FROM v$sys_time_model
                WHERE stat_name IN ('DB time', 'DB CPU')
            """) or {}

            library = qone("library_cache", """
                SELECT SUM(pins) AS pins, SUM(pinhits) AS pinhits, SUM(reloads) AS reloads
                FROM v$librarycache
            """) or {}

            top_sql_cpu = qall("top_sql_cpu", """
                SELECT sql_id,
                       SUBSTR(sql_text, 1, 200) AS sql_text_short,
                       executions,
                       ROUND(cpu_time / 1000000, 2) AS cpu_seconds,
                       ROUND(elapsed_time / 1000000, 2) AS elapsed_seconds,
                       parsing_schema_name
                FROM v$sql
                WHERE executions > 0 AND cpu_time > 0
                  AND parsing_schema_name NOT IN ('SYS', 'SYSTEM')
                ORDER BY cpu_time DESC
                FETCH FIRST 5 ROWS ONLY
            """, max_rows=5)

            top_cpu_sessions = qall("top_cpu_sessions", """
                SELECT * FROM (
                    SELECT
                        s.sid,
                        s.serial#,
                        NVL(s.username, 'SYS') AS username,
                        s.program,
                        s.status,
                        ROUND(st.value / 100, 2) AS cpu_seconds,
                        s.wait_class,
                        s.event
                    FROM v$session s
                    JOIN v$sesstat st ON s.sid = st.sid
                    JOIN v$statname sn ON st.statistic# = sn.statistic#
                    WHERE sn.name = 'CPU used by this session'
                      AND s.type = 'USER'
                      AND st.value > 0
                    ORDER BY st.value DESC
                ) WHERE ROWNUM <= 5
            """, max_rows=5)

            active_sessions = qall("active_sessions", """
                SELECT sid, serial#, username, program, event, wait_class, seconds_in_wait, sql_id
                FROM v$session
                WHERE type = 'USER' AND status = 'ACTIVE' AND wait_class <> 'Idle'
                ORDER BY seconds_in_wait DESC NULLS LAST
                FETCH FIRST 20 ROWS ONLY
            """, max_rows=20)

            sysmetric_rows = qall("sysmetric", """
                SELECT group_id, metric_name, ROUND(value, 4) AS value
                FROM v$sysmetric
                WHERE metric_name IN (
                    'Host CPU Utilization (%)', 'Database CPU Time Ratio', 'Database Wait Time Ratio',
                    'Executions Per Sec', 'User Transaction Per Sec', 'SQL Service Response Time',
                    'Average Active Sessions', 'CPU Usage Per Sec'
                )
                ORDER BY group_id, metric_name
            """, max_rows=80)
            sysmetric = _dedupe_sysmetric(sysmetric_rows)

            windowed_rows = qall("windowed_metrics", """
                SELECT group_id, metric_name, ROUND(value, 4) AS value
                FROM v$metric
                WHERE metric_name IN (
                    'Average Active Sessions', 'Database Wait Time Ratio'
                )
                ORDER BY CASE WHEN group_id IN (2, 18) THEN 0 WHEN group_id = 3 THEN 1 ELSE 2 END,
                         group_id, metric_id
            """, max_rows=30) or []
            windowed = _pick_windowed_metrics(windowed_rows)

            has_host_cpu = any(str(row.get("metric_name") or "").lower() == "host cpu utilization (%)" and row.get("value") is not None for row in sysmetric)
            if not has_host_cpu:
                osstat = qone("osstat_cpu", """
                    SELECT
                        MAX(CASE WHEN stat_name = 'BUSY_TIME' THEN value END) AS busy_time,
                        MAX(CASE WHEN stat_name = 'IDLE_TIME' THEN value END) AS idle_time
                    FROM v$osstat
                    WHERE stat_name IN ('BUSY_TIME', 'IDLE_TIME')
                """) or {}
                busy = osstat.get("busy_time")
                idle = osstat.get("idle_time")
                try:
                    busy_f = float(busy) if busy is not None else None
                    idle_f = float(idle) if idle is not None else None
                except Exception:
                    busy_f = idle_f = None
                if busy_f is not None and idle_f is not None and (busy_f + idle_f) > 0:
                    host_cpu_pct = round((busy_f / (busy_f + idle_f)) * 100, 4)
                    sysmetric.append({"metric_name": "Host CPU Utilization (%)", "value": host_cpu_pct})

            total_mb = float(sga.get("total_mb") or 0)
            free_mb = float(sga_free.get("free_mb") or 0)
            used_mb = max(total_mb - free_mb, 0)
            sga_usage_pct = round((used_mb / total_mb) * 100, 2) if total_mb else None

            logical = float(sysstat.get("logical_reads") or 0)
            physical = float(sysstat.get("physical_reads") or 0)
            # Deynao parity: raw cumulative hit ratio (physical/logical).
            buffer_hit = (
                round((1 - physical / logical) * 100, 2) if logical else None
            )

            parses = float(sysstat.get("parse_total") or 0)
            hard = float(sysstat.get("parse_hard") or 0)
            hard_parse_pct = round((hard / parses) * 100, 2) if parses else None

            pins = float(library.get("pins") or 0)
            pinhits = float(library.get("pinhits") or 0)
            lib_hit = round((pinhits / pins) * 100, 2) if pins else None

            db_time = float(time_model.get("db_time") or 0)
            db_cpu = float(time_model.get("db_cpu") or 0)
            cpu_ratio = round((db_cpu / db_time) * 100, 2) if db_time else None
            wait_ratio = round(100 - cpu_ratio, 2) if cpu_ratio is not None else None

            has_aas = any(
                str(row.get("metric_name") or "") == "Average Active Sessions"
                and row.get("value") is not None
                for row in sysmetric
            )
            windowed_aas = windowed.get("Average Active Sessions")
            if not has_aas and windowed_aas is not None:
                sysmetric.append({"metric_name": "Average Active Sessions", "value": round(windowed_aas, 4)})
            elif not has_aas and db_time:
                uptime_row = qone("instance_uptime", """
                    SELECT ROUND((CAST(SYS_EXTRACT_UTC(SYSTIMESTAMP) AS DATE)
                                  - CAST(startup_time AS DATE)) * 86400, 2) AS uptime_seconds
                    FROM v$instance
                """) or {}
                uptime_seconds = float(uptime_row.get("uptime_seconds") or 0)
                if uptime_seconds > 0:
                    aas = round((db_time / 1_000_000) / uptime_seconds, 4)
                    sysmetric.append({"metric_name": "Average Active Sessions", "value": aas})

            io_wait_pct_value = io_wait.get("io_wait_pct")

            payload = {
                "sga": {
                    "total_mb": total_mb, "free_mb": free_mb, "used_mb": round(used_mb, 2),
                    "usage_pct": sga_usage_pct,
                    "target_mb": sga_params.get("target_mb"),
                    "max_mb": sga_params.get("max_mb"),
                    "memory_target_mb": sga_params.get("memory_target_mb"),
                },
                "sga_components": sga_components,
                "pga": {
                    "target_mb": pga.get("target_mb"),
                    "allocated_mb": pga.get("allocated_mb"),
                    "inuse_mb": pga.get("inuse_mb"),
                    "max_allocated_mb": pga.get("max_allocated_mb"),
                    "freeable_mb": pga.get("freeable_mb"),
                    "limit_mb": pga_limit.get("limit_mb"),
                    "cache_hit_pct": pga.get("cache_hit_pct"),
                },
                "ratios": {
                    "buffer_cache_hit_pct": buffer_hit,
                    "library_cache_hit_pct": lib_hit,
                    "hard_parse_pct": hard_parse_pct,
                    "db_cpu_ratio_pct": cpu_ratio,
                    "db_wait_ratio_pct": wait_ratio,
                },
                "activity": {
                    "executions": sysstat.get("execute_count"),
                    "user_commits": sysstat.get("user_commits"),
                    "user_rollbacks": sysstat.get("user_rollbacks"),
                },
                "workarea": workarea,
                "io_counters": {
                    "logical_reads": sysstat.get("logical_reads"),
                    "physical_reads": sysstat.get("physical_reads"),
                    "physical_writes": sysstat.get("physical_writes"),
                },
                "library_cache": {
                    "pins": library.get("pins"),
                    "hits": library.get("pinhits"),
                    "reloads": library.get("reloads"),
                },
                "top_segments": top_segments,
                "time_model": time_model,
                "cpu_count": cpu_count,
                "latch": latch,
                "waitstat": waitstat,
                "io_perf": {
                    **({"avg_latency_ms": io_latency.get("avg_latency_ms")} if "avg_latency_ms" in io_latency else {}),
                    **({"io_wait_pct": io_wait_pct_value} if io_wait_pct_value is not None else {}),
                },
                "memory_symptoms": memory_symptoms,
                "sysmetric": sysmetric,
                "top_sql_cpu": top_sql_cpu,
                "top_cpu_sessions": top_cpu_sessions,
                "active_sessions": active_sessions,
                "warnings": warnings,
            }
            status = "success" if not warnings else "partial"
            summary = "Performance collectée." if not warnings else f"Performance collectée partiellement ({len(warnings)} métrique(s) indisponible(s))."
            return CollectorResult(
                domain="performance", status=status, collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary=summary, payload=payload,
            )
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(
                domain="performance", status="failed", collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Échec collecte performance.", payload={"warnings": warnings},
                error_code=code, error_message=msg,
            )
        finally:
            try:
                conn and conn.close()
            except Exception:
                pass
