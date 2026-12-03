"""Diagnostic alert collector (read-only)."""

from __future__ import annotations

import math
import re
import time
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any

from app.services.oracle.collectors._sql import fetch_all, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


def _parse_ts(value: object) -> datetime | None:
    if not isinstance(value, str) or not value.strip():
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%dT%H:%M:%S.%f"):
        try:
            dt = datetime.strptime(value.strip().replace("Z", "")[:26], fmt)
            return dt.replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00").replace(" ", "T", 1))
        return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)
    except ValueError:
        return None


_ORA_RE = re.compile(r"ORA-\d{5}")


def _normalize_msg(text: str) -> str:
    t = re.sub(r"\s+", " ", (text or "").strip())
    t = _ORA_RE.sub("ORA-#####", t)
    t = re.sub(r"\d+", "#", t)
    return t[:200]


def _extract_ora_code(text: str) -> str | None:
    m = _ORA_RE.search((text or "").upper())
    return m.group(0) if m else None


def _severity(level: Any, text: str) -> str:
    try:
        lvl = int(level)
    except Exception:
        lvl = 16
    u = (text or "").upper()
    ora = _extract_ora_code(u)
    if lvl <= 1 or ora in {"ORA-00600", "ORA-07445", "ORA-04031", "ORA-04036"}:
        return "critical"
    if ora and "WARNING" not in u:
        return "warning"
    if lvl <= 8:
        return "warning"
    return "info"


def aggregate_alerts(rows: list[dict[str, Any]], now: datetime | None = None) -> dict[str, Any]:
    """Aggregate raw V$DIAG_ALERT_EXT rows into Deynao-realtime-like summary."""
    now = now or datetime.now(timezone.utc)
    groups: dict[str, dict[str, Any]] = {}
    for r in rows:
        if not isinstance(r, dict):
            continue
        msg = str(r.get("message_text") or r.get("message") or "")
        ora_code = _extract_ora_code(msg)
        norm = _normalize_msg(msg)
        key = ora_code or norm
        sev = _severity(r.get("message_level"), msg)
        ts = _parse_ts(r.get("originating_timestamp") or r.get("timestamp"))
        g = groups.get(key)
        if g is None:
            g = {
                "id": f"AGG-{len(groups)+1}",
                "timestamp": ts.isoformat() if ts else None,
                "error_code": ora_code or ("DIAG-LONG" if sev == "info" else "DIAG-ERROR"),
                "severity": sev,
                "message": msg[:500],
                "frequency": 0,
                "total_occurrences": 0,
                "first_occurrence": ts,
                "last_occurrence": ts,
                "is_aggregated": False,
                "aggregation_key": key,
                "aggregation_strategy": "ora_code" if ora_code else "normalized_message",
            }
            groups[key] = g
        sev_rank = {"info": 0, "warning": 1, "critical": 2}
        if sev_rank.get(sev, 0) > sev_rank.get(g["severity"], 0):
            g["severity"] = sev
            if not ora_code:
                g["error_code"] = "DIAG-LONG" if sev == "info" else "DIAG-ERROR"
        g["frequency"] += 1
        g["total_occurrences"] += 1
        if ts is not None:
            if g["last_occurrence"] is None or ts > g["last_occurrence"]:
                g["last_occurrence"] = ts
                g["timestamp"] = ts.isoformat()
            if g["first_occurrence"] is None or ts < g["first_occurrence"]:
                g["first_occurrence"] = ts
        g["is_aggregated"] = g["total_occurrences"] > 1

    alerts = list(groups.values())
    for a in alerts:
        a["first_occurrence"] = a["first_occurrence"].isoformat() if a["first_occurrence"] else None
        a["last_occurrence"] = a["last_occurrence"].isoformat() if a["last_occurrence"] else None

    critical = sum(1 for a in alerts if a["severity"] == "critical")
    warning = sum(1 for a in alerts if a["severity"] == "warning")
    info = sum(1 for a in alerts if a["severity"] == "info")
    total = len(alerts)
    recent = 0
    for a in alerts:
        ts = _parse_ts(a.get("timestamp"))
        if ts is not None and (now - ts).total_seconds() < 3600:
            recent += 1

    # Deynao-realtime-compatible score (evidence-guided approximation).
    # Observed P1: 1 warning, recent, aggregated => 92.
    penalty = critical * 15.0
    if warning > 0:
        penalty += 8.0 if warning == 1 else 5.0 + min(25.0, math.log(1 + warning) * 7.0)
    if recent > 0 and warning == 0 and critical == 0:
        penalty += 3.0
    if total > 10:
        penalty += min(10.0, math.log(total / 10.0) * 4.0)
    score = max(0, min(100, int(round(100.0 - penalty))))

    return {
        "window_hours": 24,
        "alerts": alerts,
        "health_score": {
            "score": score,
            "source": "oradbmon_aggregated_realtime",
            "rule_version": "p3c-evidence-v2",
        },
        "summary": {
            "total_errors": total,
            "critical_count": critical,
            "warning_count": warning,
            "info_count": info,
            "is_aggregated": True,
            "original_total": len(rows),
            "aggregated_count": total,
        },
        "metadata": {
            "aggregation_applied": True,
            "source": "v$diag_alert_ext",
            "aggregation_key_strategy": "ora_code_or_normalized_message",
            "score_rule_version": "p3c-evidence-v2",
        },
    }


class AlertsCollector(OracleCollector):
    domain = "alerts"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter(); collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="alerts", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            rows = fetch_all(conn, """
                SELECT TO_CHAR(originating_timestamp,\'YYYY-MM-DD HH24:MI:SS\') AS originating_timestamp,
                       message_type, message_level, host_id, host_address, message_text, component_id
                FROM v$diag_alert_ext
                WHERE originating_timestamp >= SYSDATE - 1
                ORDER BY originating_timestamp DESC
            """, max_rows=100)
            payload = aggregate_alerts(rows)
            return CollectorResult(domain="alerts", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Alertes diagnostic collectées.",
                                   payload=payload)
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="alerts", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte alertes.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
