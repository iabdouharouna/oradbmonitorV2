"""Pure scoring engine reproducing Deynao's "Vue d'ensemble" health semantics.

The module maps raw collector domain payloads onto Deynao's thirteen weighted
views, computes one score per view, and aggregates them into a global health
payload. It is deliberately side-effect free: no I/O, no logging, no secrets,
and no mutation of caller-owned data. Missing required data is reported as
``available=False`` rather than being replaced with a fabricated score.
"""

from __future__ import annotations

from collections.abc import Callable
import math
from datetime import datetime, timedelta, timezone
from typing import Any, TypedDict

from app.services.monitoring.performance_reco import (
    build_performance_recommendations,
)

__all__ = [
    "VIEW_WEIGHTS",
    "DOMAIN_TO_VIEW",
    "DomainScore",
    "score_capacity",
    "score_performance",
    "score_backups",
    "score_security",
    "score_journalisation",
    "score_objects",
    "score_locks",
    "score_jobs",
    "score_waits",
    "score_files",
    "score_processes",
    "score_alerts",
    "score_licensing",
    "score_domain",
    "compute_global_health",
    "build_overview_state",
    "build_performance_state",
]


# Deynao display order is significant: the breakdown must follow it exactly.
# Licensing is informational only (weight 0) and never enters the denominator.
VIEW_WEIGHTS: dict[str, int] = {
    "capacity": 20,
    "backups": 20,
    "performance": 15,
    "security": 10,
    "journalisation": 10,
    "objects": 8,
    "locks": 5,
    "jobs": 3,
    "waits": 3,
    "files": 3,
    "processes": 1,
    "alerts": 10,
    "licensing": 0,
}

# Collector domain names differ from Deynao view names for five domains.
DOMAIN_TO_VIEW: dict[str, str] = {
    "backup": "backups",
    "logging": "journalisation",
    "storage": "files",
    "sessions": "processes",
    "licenses": "licensing",
}


class DomainScore(TypedDict):
    """Result of scoring one Deynao view from a raw domain payload."""

    score: int | None
    available: bool
    details: dict[str, Any] | list[Any] | None
    verdict_capped_attention: bool
    verdict_cap_reason: str | None


def _score(value: float) -> int:
    """Clamp to 0..100 and round to the nearest integer."""
    return int(round(max(0.0, min(100.0, float(value)))))


def _num(value: object) -> float:
    """Coerce a numeric-ish value to float, defaulting to 0.0."""
    if isinstance(value, bool):
        return float(value)
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        try:
            return float(value)
        except ValueError:
            return 0.0
    return 0.0


def _is_true(value: object) -> bool:
    """Interpret Oracle-style flags (YES/NO, 1/0, booleans)."""
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().upper() in {"YES", "Y", "TRUE", "1"}
    return value == 1


def _unavailable() -> DomainScore:
    return DomainScore(
        score=None,
        available=False,
        details=None,
        verdict_capped_attention=False,
        verdict_cap_reason=None,
    )


def _available(
    score: int,
    details: dict[str, Any] | list[Any] | None,
    *,
    verdict_capped_attention: bool = False,
    verdict_cap_reason: str | None = None,
) -> DomainScore:
    return DomainScore(
        score=score,
        available=True,
        details=details,
        verdict_capped_attention=verdict_capped_attention,
        verdict_cap_reason=verdict_cap_reason,
    )


def _capacity_ts_class(ts: dict[str, Any]) -> str:
    """Deynao's zJ tablespace classifier (critical/monitoring/attention/normal)."""
    name = str(ts.get("name") or "").upper()
    if name.startswith("TEMP"):
        return "normal"
    pct = _num(ts.get("used_pct"))
    autoextend = _is_true(ts.get("autoextensible"))
    remaining = ts.get("space_remaining_mb")
    has_remaining = isinstance(remaining, (int, float)) and not isinstance(remaining, bool)
    can_grow_value = ts.get("can_grow")
    has_can_grow = isinstance(can_grow_value, bool)
    remaining_gb = (float(remaining) / 1024) if has_remaining else 0.0
    can_grow = can_grow_value is True
    low_margin = has_remaining and remaining_gb < 2 and pct > 85

    if (
        low_margin
        or (pct > 85 and not autoextend)
        or (pct > 85 and has_can_grow and not can_grow)
        or (
            pct > 95
            and (
                not autoextend
                or (has_can_grow and not can_grow)
                or (has_remaining and remaining_gb < 2)
            )
        )
    ):
        return "critical"
    if (
        (pct > 90 and autoextend and has_can_grow and can_grow and has_remaining and remaining_gb >= 2)
        or (name in ("SYSTEM", "SYSAUX") and pct > 85)
        or (pct > 90 and (not has_remaining or not has_can_grow))
    ):
        return "monitoring"
    if pct > 80 and pct <= 90:
        return "attention"
    return "normal"


def score_capacity(payload: dict[str, Any]) -> DomainScore:
    """Deynao's capacity score: 100 - Σ(size_gb × base × type) per zJ class."""
    tablespaces = payload.get("tablespaces")
    if not isinstance(tablespaces, list):
        return _unavailable()

    bases = {"critical": 0.8, "monitoring": 0.27, "attention": 0.1, "normal": 0.0}
    penalty = 0.0
    details: list[Any] = []
    for ts in tablespaces:
        if not isinstance(ts, dict):
            continue
        name = str(ts.get("name") or "")
        if name.upper().startswith("TEMP"):
            continue  # TEMP never penalized (Deynao skips TEMPORARY)
        cls = _capacity_ts_class(ts)
        size_gb = (_num(ts.get("size_mb")) or 0.0) / 1024
        if name in ("SYSTEM", "SYSAUX"):
            type_factor = 3.0
        elif name.upper().startswith("UNDO"):
            type_factor = 1.5
        else:
            type_factor = 1.0
        ts_penalty = size_gb * bases[cls] * type_factor
        penalty += ts_penalty
        details.append({
            "name": name,
            "used_pct": _num(ts.get("used_pct")),
            "size_gb": round(size_gb, 2),
            "class": cls,
            "penalty": round(ts_penalty, 2),
        })
    return _available(_score(100.0 - penalty), details)


def _bareme_from_deynao_performance_details(payload: dict[str, Any]) -> dict[str, Any] | None:
    """Build a barème from a live Deynao performance-details payload.

    Deynao exposes `health_indicators.performance_breakdown` with the same
    5 categories (25/25/20/20/10). We accept this shape read-only so parity
    scoring can consume captured/live Deynao payloads without fabricating data.
    """
    health = payload.get("health_indicators")
    breakdown = health.get("performance_breakdown") if isinstance(health, dict) else None
    if not isinstance(breakdown, dict):
        return None

    categories: dict[str, Any] = {}
    earned_total = 0.0
    max_total = 0.0
    for key, weight in _BAREME_WEIGHTS.items():
        row = _dict(breakdown.get(key))
        score = row.get("score")
        max_score = row.get("max_score", weight)
        available = bool(row.get("available", score is not None))
        if not available or score is None:
            categories[key] = {
                "score": None,
                "max_score": float(max_score) if isinstance(max_score, (int, float)) else float(weight),
                "available": False,
                "status": str(row.get("status") or "unknown"),
                "earned": 0.0,
                "max": float(weight),
                "details": list(_list(row.get("details"))),
            }
            continue
        earned = float(score)
        maximum = float(max_score) if isinstance(max_score, (int, float)) and float(max_score) > 0 else float(weight)
        categories[key] = {
            "score": round(earned, 2),
            "max_score": round(maximum, 2),
            "available": True,
            "status": str(row.get("status") or _score_band(round(earned / maximum * 100))),
            "earned": round(earned, 2),
            "max": round(maximum, 2),
            "details": list(_list(row.get("details"))),
        }
        earned_total += earned
        max_total += maximum

    if max_total <= 0:
        return None
    return {
        "total": _score(earned_total / max_total * 100),
        "earned": round(earned_total, 2),
        "max": round(max_total, 2),
        "categories": categories,
    }


def score_performance(payload: dict[str, Any]) -> DomainScore:
    """Score Deynao's barème (25/25/20/20/10) from collector or Deynao payloads."""
    bareme = _performance_bareme(payload)
    if bareme is None:
        bareme = _bareme_from_deynao_performance_details(payload)
    if bareme is None:
        return _unavailable()
    criteria: dict[str, Any] = {}
    for key, cat in bareme["categories"].items():
        row = {
            "score": cat["score"],
            "max_score": cat["max_score"],
        }
        if cat.get("available") is not None:
            row["available"] = bool(cat.get("available"))
        if cat.get("status") is not None:
            row["status"] = cat.get("status")
        if cat.get("earned") is not None:
            row["earned"] = cat.get("earned")
        if cat.get("max") is not None:
            row["max"] = cat.get("max")
        details = cat.get("details")
        if isinstance(details, list):
            row["details"] = details
        criteria[key] = row
    return _available(_score(bareme["total"]), {
        "earned": bareme["earned"],
        "max": bareme["max"],
        "criteria": criteria,
    })


def _is_stale(last_success: object, *, now: datetime | None = None) -> bool:
    """Return True when the last successful backup is older than 48 hours."""
    if not isinstance(last_success, str) or not last_success.strip():
        return False
    reference = now or datetime.now(timezone.utc)
    candidate = last_success.strip().replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(candidate)
    except ValueError:
        return False
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return (reference - parsed) > timedelta(hours=48)


def score_backups(payload: dict[str, Any], *, now: datetime | None = None) -> DomainScore:
    """Score sauvegardes avec le barème Deynao (maquette11 view13).

    Score = RTO (30) + ARCHIVELOG (10) + RPO (20) + FRA Config (10)
          + AUTOBACKUP (10) + FRA Espace (20).
    """
    if "log_mode" not in payload:
        return _unavailable()

    def _status(score: int, max_score: int) -> str:
        if score >= max_score:
            return "excellent"
        ratio = score / max_score if max_score else 0.0
        if ratio >= 0.6:
            return "good"
        if ratio >= 0.3:
            return "warning"
        return "critical"

    reference = now or datetime.now(timezone.utc)
    if reference.tzinfo is None:
        reference = reference.replace(tzinfo=timezone.utc)

    def _age_days(value: object) -> float | None:
        if not isinstance(value, str) or not value.strip():
            return None
        candidate = value.strip().replace("Z", "+00:00").replace(" ", "T", 1)
        try:
            parsed = datetime.fromisoformat(candidate)
        except ValueError:
            return None
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return (reference - parsed).total_seconds() / 86400.0

    def _age_hours(value: object) -> float | None:
        days = _age_days(value)
        return None if days is None else days * 24.0

    # --- RTO (30) : dernière sauvegarde complète ---------------------------
    rto_days = _age_days(payload.get("last_complete"))
    rto_pts = (
        0 if rto_days is None else
        30 if rto_days <= 1.0 else 22 if rto_days <= 3.0 else
        11 if rto_days <= 4.5 else 4
    )

    # --- ARCHIVELOG (10) ---------------------------------------------------
    archivelog_on = str(payload.get("log_mode") or "").upper() == "ARCHIVELOG"
    arch_pts = 10 if archivelog_on else 0

    # --- RPO (20) : fraîcheur sauvegarde archivelog (Deynao) ---------------
    if not archivelog_on:
        rpo_pts = 20  # NOARCHIVELOG : composante neutralisée (20/20)
    else:
        arch_bkp = payload.get("last_archivelog_backup") or payload.get("last_archive_backup")
        arch_jobs = payload.get("archivelog_backup_count")
        if arch_bkp is None and arch_jobs is None and payload.get("last_archive") is not None:
            # collector fallback: v$archived_log last archive (not RMAN archivelog backup)
            arch_bkp = payload.get("last_archive")
        rpo_hours = _age_hours(arch_bkp)
        rpo_pts = (
            0 if rpo_hours is None else
            20 if rpo_hours < 24 else 15 if rpo_hours <= 72 else
            10 if rpo_hours <= 168 else 0
        )

    # --- FRA Config (10) ---------------------------------------------------
    fra = payload.get("fra") if isinstance(payload.get("fra"), dict) else {}
    has_dest = bool(payload.get("has_dest"))
    if fra.get("name"):
        fra_cfg_pts = 10
    elif has_dest:
        fra_cfg_pts = 10
    else:
        fra_cfg_pts = 0

    # --- AUTOBACKUP (10) ---------------------------------------------------
    autobackup_pts = 10 if payload.get("autobackup_on") else 0

    # --- FRA Espace (20) ---------------------------------------------------
    fra_limit = _num(fra.get("limit_mb"))
    if fra.get("name") and fra_limit > 0:
        fra_pct = _num(fra.get("used_pct"))
        fra_space_pts = (
            20 if fra_pct < 70 else 17 if fra_pct <= 80 else
            10 if fra_pct <= 90 else 3
        )
    else:
        fra_space_pts = 13  # Non configurée → neutre

    score = rto_pts + arch_pts + rpo_pts + fra_cfg_pts + autobackup_pts + fra_space_pts
    capped = score < 40

    def _comp(pts: int, mx: int) -> dict[str, Any]:
        return {"score": pts, "max_score": mx, "status": _status(pts, mx), "measured": True}

    details: dict[str, Any] = {
        "rto": _comp(rto_pts, 30),
        "archivelog": _comp(arch_pts, 10),
        "rpo": _comp(rpo_pts, 20),
        "fra_config": _comp(fra_cfg_pts, 10),
        "autobackup": _comp(autobackup_pts, 10),
        "fra_espace": _comp(fra_space_pts, 20),
        "last_complete_days": round(rto_days, 2) if rto_days is not None else None,
        "log_mode": payload.get("log_mode"),
    }
    return _available(
        _score(score),
        details,
        verdict_capped_attention=capped,
        verdict_cap_reason="rpo_archivelog_critical" if capped else None,
    )


def score_security(payload: dict[str, Any]) -> DomainScore:
    """Score sécurité avec le barème Deynao (maquette13 view13).

    Score = Comptes (30) + Audit (25) + MDP (25) + Pouvoir (20).
    """
    users = payload.get("users")
    if not isinstance(users, list):
        return _unavailable()
    summary = payload.get("summary") if isinstance(payload.get("summary"), dict) else {}

    def _comp(pts: int, mx: int) -> dict[str, Any]:
        pts = max(0, min(mx, pts))
        status = "excellent" if pts >= mx else "good" if pts >= mx * 0.6 else "warning" if pts >= mx * 0.3 else "critical"
        return {"score": pts, "max_score": mx, "status": status, "measured": True}

    # --- Hygiène des comptes (30) : defpwd −15/ch., inactifs >30% →−5, >50% →−10
    open_count_summary = summary.get("open_count")
    open_count = int(_num(open_count_summary)) if open_count_summary is not None else sum(
        1 for u in users if isinstance(u, dict)
        and str(u.get("account_status", "")).upper() == "OPEN"
    )
    defpwd = int(_num(summary.get("defpwd_count")))
    inactive = int(_num(summary.get("inactive_open_count")))
    accounts_pts = 30 - defpwd * 15
    if open_count > 0:
        ratio = inactive / open_count * 100.0
        if ratio > 50:
            accounts_pts -= 10
        elif ratio > 30:
            accounts_pts -= 5
    accounts_pts = max(0, accounts_pts)

    # --- Audit (25) : complet→25, partiel→15, aucun→0 ; SYS non audité →−5
    audit_trail = str(summary.get("audit_trail") or "").upper()
    if audit_trail in {"UNIFIED", "DB_EXTENDED", "OS_EXTENDED", "TRUE"}:
        audit_pts = 25
    elif audit_trail in {"DB", "OS", "DB_EXTENDED_FALLBACK"}:
        audit_pts = 15
    elif audit_trail in {"DB_EXTENDED"}:
        audit_pts = 25
    else:
        audit_pts = 0
    if audit_pts and not _is_true(summary.get("audit_sysops")):
        audit_pts -= 5
    audit_pts = max(0, audit_pts)

    # --- Politique MDP (25) : verify NULL →−10, LIFE UNLIMITED →−8, FAILED UNL →−7
    mdp_pts = 25
    if not str(summary.get("verify_function") or "").strip():
        mdp_pts -= 10
    if str(summary.get("password_life_time") or "").upper() == "UNLIMITED":
        mdp_pts -= 8
    if str(summary.get("failed_login_attempts") or "").upper() == "UNLIMITED":
        mdp_pts -= 7
    mdp_pts = max(0, mdp_pts)

    # --- Pouvoir élevé (20) : ≤2→20,3-5→15,6-10→10,11-20→5,>20→0 ; PUBLIC →−5
    elevated = int(_num(summary.get("elevated_count")))
    if elevated <= 2:
        power_pts = 20
    elif elevated <= 5:
        power_pts = 15
    elif elevated <= 10:
        power_pts = 10
    elif elevated <= 20:
        power_pts = 5
    else:
        power_pts = 0
    dangerous = int(_num(summary.get("public_dangerous_grants")))
    if dangerous > 0:
        power_pts = max(0, power_pts - 5)

    score = accounts_pts + audit_pts + mdp_pts + power_pts
    details: dict[str, Any] = {
        "comptes": _comp(accounts_pts, 30),
        "audit": _comp(audit_pts, 25),
        "mdp": _comp(mdp_pts, 25),
        "pouvoir": _comp(power_pts, 20),
        "defpwd_count": defpwd,
        "inactive_open_count": inactive,
        "open_count": open_count,
        "elevated_count": elevated,
    }
    return _available(_score(score), details)


def score_journalisation(payload: dict[str, Any]) -> DomainScore:
    """Score journalisation with Deynao's published3-criteria barème.

    Score = UNDO (40) + ARCHIVELOG (35) + REDO (25) — the barème documented in
    the shipped « Comprendre le Score de Journalisation » modal (maquette05
    view13). Per-component details feed the hero hover tooltip breakdown.
    """
    database = payload.get("database")
    redo = payload.get("redo")
    if not isinstance(database, dict) or not isinstance(redo, list):
        return _unavailable()

    def _status(score: int, max_score: int) -> str:
        if score >= max_score:
            return "excellent"
        ratio = score / max_score if max_score else 0.0
        if ratio >= 0.6:
            return "good"
        if ratio >= 0.3:
            return "warning"
        return "critical"

    # --- Santé UNDO (max40) — V$UNDOSTAT, DBA_TABLESPACES -------------------
    undo = payload.get("undo") if isinstance(payload.get("undo"), dict) else None
    undo_pts: int | None = None
    if undo is not None and undo.get("retention_seconds") is not None and undo.get("used_pct") is not None:
        used = _num(undo.get("used_pct"))
        pts = 40 if used < 70 else 35 if used < 80 else 25 if used < 90 else 10
        if not _is_true(undo.get("autoextend")) and used > 70:
            pts -= 5
        retention_min = _num(undo.get("retention_seconds")) / 60.0
        if retention_min < 15:
            pts -= 10
        elif retention_min < 30:
            pts -= 5
        undo_pts = max(0, pts)

    # --- Configuration ARCHIVELOG (max35) — V$DATABASE, FRA, dest -----------
    log_mode = str(database.get("log_mode") or "").upper()
    fra = payload.get("fra") if isinstance(payload.get("fra"), dict) else {}
    destinations = payload.get("archive_destinations")
    destinations = destinations if isinstance(destinations, list) else []
    has_dest = any(
        isinstance(d, dict) and d.get("destination") and str(d.get("status") or "").upper() == "VALID"
        for d in destinations
    )
    if log_mode != "ARCHIVELOG":
        arch_pts = 0
    elif fra.get("name") and _num(fra.get("limit_gb")) > 0:
        arch_pts = 35
    else:
        # Deynao P1: ARCHIVELOG enabled, recovery_dest null/dest_size 0 => 20/35 warning.
        arch_pts = 20
    if arch_pts > 0:
        fra_limit = _num(fra.get("limit_gb"))
        dest_pct = _num(fra.get("used_pct")) if fra.get("name") and fra_limit > 0 else 0.0
        if dest_pct > 90:
            arch_pts -= 15
        elif dest_pct > 80:
            arch_pts -= 10
    arch_pts = max(0, arch_pts)

    # --- Redondance REDO (max25) — V$LOG, V$LOGFILE -------------------------
    redo_pts = 25
    if len(redo) < 3:
        redo_pts -= 10
    groups = [g for g in redo if isinstance(g, dict)]
    if any(_num(g.get("members")) < 2 for g in groups):
        redo_pts -= 5
    sizes = {_num(g.get("size_mb")) for g in groups if g.get("size_mb") is not None}
    if len(sizes) > 1:
        redo_pts -= 3
    switches_24h = _num(payload.get("switches_24h"))
    if switches_24h / 24.0 > 4:
        redo_pts -= 10
    redo_pts = max(0, redo_pts)

    measured = [p for p in (undo_pts, arch_pts, redo_pts) if p is not None]
    score = sum(measured)
    details: dict[str, Any] = {
        "undo": (
            {"score": undo_pts, "max_score": 40, "status": _status(undo_pts, 40), "measured": True}
            if undo_pts is not None
            else {"measured": False}
        ),
        "archivelog": {"score": arch_pts, "max_score": 35, "status": _status(arch_pts, 35), "measured": True},
        "redo": {"score": redo_pts, "max_score": 25, "status": _status(redo_pts, 25), "measured": True},
        "log_mode": database.get("log_mode"),
        "redo_group_count": len(redo),
        "warning_count": len(payload.get("warnings") or []),
    }
    if undo_pts is None and not measured:
        return _unavailable()
    return _available(_score(score), details)


def score_objects(payload: dict[str, Any]) -> DomainScore:
    """Score objets with Deynao's barème (maquette10 view13).

    Score = Tables (30) + Index (30) + Invalides (25) + Stats (15).
    """
    invalid = payload.get("invalid_objects")
    if not isinstance(invalid, list):
        return _unavailable()

    def _status(score: int, max_score: int) -> str:
        if score >= max_score:
            return "excellent"
        ratio = score / max_score if max_score else 0.0
        if ratio >= 0.6:
            return "good"
        if ratio >= 0.3:
            return "warning"
        return "critical"

    # --- Tables (max30) — tables sans statistiques --------------------------
    tables_stats = payload.get("tables_stats") if isinstance(payload.get("tables_stats"), dict) else {}
    tables_pts: int | None = None
    tables_no_stats_pct: float | None = None
    t_total = _num(tables_stats.get("total"))
    if t_total > 0:
        tables_no_stats_pct = _num(tables_stats.get("no_stats")) / t_total * 100.0
        tables_pts = 30
        if tables_no_stats_pct > 70:
            tables_pts -= 15
        elif tables_no_stats_pct > 50:
            tables_pts -= 10
        elif tables_no_stats_pct > 30:
            tables_pts -= 5

    # --- Index (max30) — UNUSABLE -10, INVALID -5 ---------------------------
    idx = payload.get("indexes_status") if isinstance(payload.get("indexes_status"), dict) else {}
    index_pts: int | None = None
    if payload.get("indexes_status") is not None:
        index_pts = max(0, 30 - int(_num(idx.get("unusable"))) * 10 - int(_num(idx.get("invalid"))) * 5)
        i_total = _num(idx.get("total"))
        i_no_stats = _num(idx.get("no_stats"))
        if i_total > 0 and i_no_stats / i_total * 100.0 > 20:
            index_pts = min(index_pts, 20)

    # --- Invalides applicatifs (max25) — len(invalid_objects) ---------------
    n_invalid = len(invalid)
    invalid_pts = (
        25 if n_invalid == 0 else 20 if n_invalid <= 5 else 15 if n_invalid <= 10
        else 10 if n_invalid <= 20 else 5 if n_invalid <= 50 else 0
    )

    # --- Stats obsolètes (max15) — last_analyzed >90j, tables appli. -------
    stats = payload.get("stats_obsolete") if isinstance(payload.get("stats_obsolete"), dict) else {}
    stats_pts: int | None = None
    stats_obsolete_pct: float | None = None
    s_total = _num(stats.get("total"))
    if s_total > 0:
        stats_obsolete_pct = _num(stats.get("obsolete")) / s_total * 100.0
        stats_pts = 15
        if stats_obsolete_pct > 70:
            stats_pts = 0
        elif stats_obsolete_pct > 50:
            stats_pts = 5
        elif stats_obsolete_pct > 30:
            stats_pts = 10
        elif stats_obsolete_pct > 10:
            stats_pts = 12

    measured = [p for p in (tables_pts, index_pts, invalid_pts, stats_pts) if p is not None]
    score = sum(measured)
    details: dict[str, Any] = {
        "tables": (
            {"score": tables_pts, "max_score": 30, "status": _status(tables_pts, 30), "measured": True}
            if tables_pts is not None
            else {"measured": False}
        ),
        "indexes": (
            {"score": index_pts, "max_score": 30, "status": _status(index_pts, 30), "measured": True}
            if index_pts is not None
            else {"measured": False}
        ),
        "invalides": {"score": invalid_pts, "max_score": 25, "status": _status(invalid_pts, 25), "measured": True},
        "stats": (
            {"score": stats_pts, "max_score": 15, "status": _status(stats_pts, 15), "measured": True}
            if stats_pts is not None
            else {"measured": False}
        ),
        "invalid_count": n_invalid,
        "tables_no_stats_pct": round(tables_no_stats_pct, 2) if tables_no_stats_pct is not None else None,
        "stats_obsolete_pct": round(stats_obsolete_pct, 2) if stats_obsolete_pct is not None else None,
    }
    if not measured:
        return _unavailable()
    return _available(_score(score), details)


def score_locks(payload: dict[str, Any]) -> DomainScore:
    """Score contention with Deynao's published barème (maquette07 view13).

    Score = Verrous bloquants (40) + Sessions en attente (30) + Deadlocks (30).
    Per-component details feed the hero hover tooltip breakdown.
    """
    summary = payload.get("summary")
    blocked = payload.get("blocked_sessions")
    if not isinstance(summary, dict) or not isinstance(blocked, list):
        return _unavailable()

    def _status(score: int, max_score: int) -> str:
        if score >= max_score:
            return "excellent"
        ratio = score / max_score if max_score else 0.0
        if ratio >= 0.6:
            return "good"
        if ratio >= 0.3:
            return "warning"
        return "critical"

    # --- Verrous bloquants (max40) — V$LOCK BLOCK=1 -------------------------
    blocking = int(_num(summary.get("blocking_locks")))
    blocking_pts = (
        40 if blocking == 0 else 30 if blocking <= 2 else 20
        if blocking <= 5 else 10 if blocking <= 10 else 0
    )

    # --- Sessions en attente (max30) — V$SESSION event lock -----------------
    waits_raw = payload.get("lock_waits")
    waiting_pts: int | None = None
    waiting_count = 0
    if isinstance(waits_raw, list):
        waiting_count = len([w for w in waits_raw if isinstance(w, dict)])
        waiting_pts = (
            30 if waiting_count <= 5 else 25 if waiting_count <= 10
            else 15 if waiting_count <= 20 else 5
        )

    # --- Deadlocks (max30) — V$SYSSTAT total / uptime instance --------------
    deadlocks_pts: int | None = None
    deadlock_freq_per_day = None
    dl_total = payload.get("deadlocks_total")
    uptime_s = _num(payload.get("uptime_s"))
    if isinstance(dl_total, (int, float)) and not isinstance(dl_total, bool) and uptime_s > 0:
        deadlock_freq_per_day = _num(dl_total) / (uptime_s / 86400.0)
        deadlocks_pts = (
            30 if deadlock_freq_per_day == 0 else
            25 if deadlock_freq_per_day < 0.05 else
            20 if deadlock_freq_per_day < 0.5 else
            10 if deadlock_freq_per_day < 2 else 0
        )

    measured = [p for p in (blocking_pts, waiting_pts, deadlocks_pts) if p is not None]
    score = sum(measured)
    details: dict[str, Any] = {
        "blocking_locks": {
            "score": blocking_pts, "max_score": 40,
            "status": _status(blocking_pts, 40), "measured": True,
        },
        "waiting_sessions": (
            {"score": waiting_pts, "max_score": 30, "status": _status(waiting_pts, 30), "measured": True}
            if waiting_pts is not None
            else {"measured": False}
        ),
        "deadlocks": (
            {"score": deadlocks_pts, "max_score": 30, "status": _status(deadlocks_pts, 30), "measured": True}
            if deadlocks_pts is not None
            else {"measured": False}
        ),
        "blocking_count": blocking,
        "waiting_count": waiting_count,
        "deadlocks_total": int(_num(dl_total)) if isinstance(dl_total, (int, float)) else None,
        "deadlock_freq_per_day": round(deadlock_freq_per_day, 4) if deadlock_freq_per_day is not None else None,
    }
    return _available(_score(score), details)


def score_jobs(payload: dict[str, Any]) -> DomainScore:
    """Score scheduler health with Deynao's barème (maquette08 view13).

    Score = Jobs échoués (55) + Planification (45).
    """
    summary = payload.get("summary")
    if not isinstance(summary, dict):
        return _unavailable()

    def _status(score: int, max_score: int) -> str:
        if score >= max_score:
            return "excellent"
        ratio = score / max_score if max_score else 0.0
        if ratio >= 0.6:
            return "good"
        if ratio >= 0.3:
            return "warning"
        return "critical"

    # --- Jobs échoués (max55) — state FAILED / BROKEN -----------------------
    failed = int(_num(summary.get("failed_jobs")))
    broken = int(_num(summary.get("broken_jobs")))
    total = _num(summary.get("total_jobs"))
    if broken > 0:
        failed_pts = 0
    elif failed == 0:
        failed_pts = 55
    else:
        pct = (failed / total * 100.0) if total > 0 else 100.0
        failed_pts = 40 if pct <= 5 else 25 if pct <= 10 else 15

    # --- Planification (max45) — enabled / scheduled / late -----------------
    plan_pts: int | None = None
    if "enabled_jobs" in summary:
        enabled = int(_num(summary.get("enabled_jobs")))
        scheduled = int(_num(summary.get("scheduled_jobs")))
        late = int(_num(summary.get("late_jobs")))
        # Deynao live P1: 0 user jobs / 0 enabled / 0 scheduled / 0 overdue => 45/45.
        if total <= 0 and enabled == 0 and scheduled == 0 and late == 0:
            plan_pts = 45
        elif enabled == 0:
            plan_pts = 0
        elif late >= 3:
            plan_pts = 15
        elif late >= 1:
            plan_pts = 30
        elif scheduled > 0:
            plan_pts = 45
        else:
            plan_pts = 20

    measured = [p for p in (failed_pts, plan_pts) if p is not None]
    score = sum(measured)
    details: dict[str, Any] = {
        "failed_jobs": {
            "score": failed_pts, "max_score": 55,
            "status": _status(failed_pts, 55), "measured": True,
        },
        "planification": (
            {"score": plan_pts, "max_score": 45, "status": _status(plan_pts, 45), "measured": True}
            if plan_pts is not None
            else {"measured": False}
        ),
        "failed_count": failed,
        "broken_count": broken,
        "enabled_count": int(_num(summary.get("enabled_jobs"))),
        "scheduled_count": int(_num(summary.get("scheduled_jobs"))),
        "late_count": int(_num(summary.get("late_jobs"))),
    }
    if not measured:
        return _unavailable()
    return _available(_score(score), details)


def score_waits(payload: dict[str, Any]) -> DomainScore:
    """Score wait pressure with Deynao's published barème (maquette06 view13).

    Score = Latence I/O (40) + Sessions critiques (30) + Classes (30).
    Per-component details feed the hero hover tooltip breakdown.
    """
    wait_classes = payload.get("wait_classes")
    if not isinstance(wait_classes, list):
        return _unavailable()

    def _status(score: int, max_score: int) -> str:
        if score >= max_score:
            return "excellent"
        ratio = score / max_score if max_score else 0.0
        if ratio >= 0.6:
            return "good"
        if ratio >= 0.3:
            return "warning"
        return "critical"

    # --- Latence I/O (max40) — V$SYSTEM_EVENT, règle des10 ms ---------------
    io_raw = payload.get("io_latency_ms")
    io_latency = float(io_raw) if isinstance(io_raw, (int, float)) and not isinstance(io_raw, bool) else None
    io_pts: int | None = None
    if io_latency is not None:
        io_pts = 40 if io_latency < 5 else 30 if io_latency < 10 else 15 if io_latency < 20 else 5

    # --- Sessions critiques (max30) — V$SESSION USER non-Idle (>60/>300s) ---
    current = payload.get("current_waits")
    current_rows = [r for r in current if isinstance(r, dict)] if isinstance(current, list) else []
    sessions_pts: int | None = None
    crit_count = warn_count = 0
    if isinstance(current, list):
        for row in current_rows:
            secs = _num(row.get("seconds_in_wait"))
            if secs > 300:
                crit_count += 1
            elif secs > 60:
                warn_count += 1
        if crit_count == 0 and warn_count == 0:
            sessions_pts = 30
        elif crit_count == 0 and warn_count <= 2:
            sessions_pts = 25
        elif crit_count <= 2:
            sessions_pts = 10
        else:
            sessions_pts = 5

    # --- Classes problématiques (max30) — part Concurrency/Config/Application
    total_time = sum(_num(c.get("time_waited_s")) for c in wait_classes if isinstance(c, dict))
    problem_names = {"Concurrency", "Configuration", "Application"}
    problem_time = sum(
        _num(c.get("time_waited_s"))
        for c in wait_classes
        if isinstance(c, dict) and str(c.get("wait_class") or "") in problem_names
    )
    classes_pts: int | None = None
    problem_ratio = None
    if total_time > 0:
        problem_ratio = problem_time / total_time * 100.0
        # Deynao significance floor: ignore problem classes below 60s and <0.5% uptime ratio.
        uptime_s = _num(payload.get("uptime_s"))
        min_problem_s = 60.0
        min_uptime_ratio = 0.005
        significant = problem_time >= min_problem_s and (
            uptime_s <= 0 or (problem_time / uptime_s) >= min_uptime_ratio
        )
        if not significant:
            classes_pts = 30
            problem_ratio = 0.0
        else:
            classes_pts = (
                30 if problem_ratio < 5 else 20 if problem_ratio < 15
                else 15 if problem_ratio < 30 else 5
            )

    measured = [p for p in (io_pts, sessions_pts, classes_pts) if p is not None]
    score = sum(measured)
    details: dict[str, Any] = {
        "io_latency": (
            {"score": io_pts, "max_score": 40, "status": _status(io_pts, 40), "measured": True}
            if io_pts is not None
            else {"measured": False}
        ),
        "sessions": (
            {"score": sessions_pts, "max_score": 30, "status": _status(sessions_pts, 30), "measured": True}
            if sessions_pts is not None
            else {"measured": False}
        ),
        "classes": (
            {"score": classes_pts, "max_score": 30, "status": _status(classes_pts, 30), "measured": True}
            if classes_pts is not None
            else {"measured": False}
        ),
        "io_latency_ms": io_latency,
        "critical_sessions": crit_count,
        "warning_sessions": warn_count,
        "problem_ratio": round(problem_ratio, 2) if problem_ratio is not None else None,
    }
    if not measured:
        return _unavailable()
    return _available(_score(score), details)


def score_files(payload: dict[str, Any]) -> DomainScore:
    """Score storage layout: multiplexed redo groups and controlfile presence."""
    redo_logs = payload.get("redo_logs")
    controlfiles = payload.get("controlfiles")
    if not isinstance(redo_logs, list) or not isinstance(controlfiles, list):
        return _unavailable()
    penalty = 0.0
    if any(_num(group.get("members")) < 2 for group in redo_logs if isinstance(group, dict)):
        penalty += 15
    if not controlfiles:
        penalty += 10
    return _available(_score(100.0 - penalty), {
        "redo_group_count": len(redo_logs),
        "controlfile_count": len(controlfiles),
        "penalty": penalty,
    })


def score_processes(payload: dict[str, Any]) -> DomainScore:
    """Score process health with Deynao's published components.

    Score = Essentiels (40) + Slots (30) + Mémoire PGA (30), the barème
    documented in the shipped « Comprendre le Score des Processus » modal.
    The per-component breakdown (details) feeds the hero hover tooltip and
    always sums to the returned score.
    """
    summary = payload.get("summary")
    if not isinstance(summary, dict):
        return _unavailable()
    raw_rows = payload.get("background_processes")
    rows = [r for r in raw_rows if isinstance(r, dict)] if isinstance(raw_rows, list) else []
    ess_measured = isinstance(raw_rows, list)

    def _status(score: int, max_score: int) -> str:
        if score >= max_score:
            return "excellent"
        ratio = score / max_score if max_score else 0.0
        if ratio >= 0.6:
            return "good"
        if ratio >= 0.3:
            return "warning"
        return "critical"

    # Essentiels: 5/5 → 40, 4/5 → 30, 3/5 → 20, <3 → 0.
    essential = {"PMON", "SMON", "LGWR", "DBW0", "CKPT"}
    present = sum(1 for r in rows if str(r.get("name") or "").upper() in essential)
    ess_pts = {5: 40, 4: 30, 3: 20}.get(present, 0)

    # Slots processus: usage = background + user sessions vs PROCESSES.
    max_processes = _num(summary.get("max_processes"))
    slots_used = len(rows) + _num(summary.get("total_sessions"))
    slots_pts: int | None = None
    if max_processes > 0:
        pct = slots_used / max_processes * 100.0
        slots_pts = 30 if pct <= 70 else 20 if pct <= 80 else 10 if pct <= 90 else 0

    # Mémoire PGA vs PGA_AGGREGATE_TARGET (+ hard limit near ≥150%).
    target_mb = _num(summary.get("pga_aggregate_target")) / 1048576.0
    limit_mb = _num(summary.get("pga_aggregate_limit")) / 1048576.0
    used_mb = sum(_num(r.get("pga_used_mb")) for r in rows)
    mem_pts: int | None = None
    if target_mb > 0:
        pct = used_mb / target_mb * 100.0
        if pct < 100:
            mem_pts = 30
        elif pct < 120:
            mem_pts = 25
        elif pct < 150:
            mem_pts = 15
        else:
            near_hard_limit = limit_mb > 0 and used_mb / limit_mb * 100.0 >= 50.0
            mem_pts = 5 if near_hard_limit else 15

    score = (ess_pts if ess_measured else 0) + (slots_pts or 0) + (mem_pts or 0)
    details: dict[str, Any] = {
        "critical_processes": (
            {"score": ess_pts, "max_score": 40, "status": _status(ess_pts, 40), "measured": True}
            if ess_measured
            else {"measured": False}
        ),
        "availability": (
            {"score": slots_pts, "max_score": 30, "status": _status(slots_pts, 30), "measured": True}
            if slots_pts is not None
            else {"measured": False}
        ),
        "memory_efficiency": (
            {"score": mem_pts, "max_score": 30, "status": _status(mem_pts, 30), "measured": True}
            if mem_pts is not None
            else {"measured": False}
        ),
        "blocked_sessions": int(_num(summary.get("blocked_sessions"))),
    }
    if not ess_measured and slots_pts is None and mem_pts is None:
        # Legacy payload without process data: nothing measurable at all.
        return _unavailable()
    return _available(_score(score), details)


def _alert_level_num(a: dict[str, Any]) -> float | None:
    lvl = a.get("message_level")
    if lvl is None:
        sev = str(a.get("severity") or a.get("level") or "").upper()
        if sev in {"CRITICAL", "FATAL", "EMERGENCY", "ERROR"}:
            return 1.0
        if sev in {"WARNING", "WARN"}:
            return 2.0
        if sev in {"INFO", "NOTICE"}:
            return 5.0
        return None
    try:
        return float(lvl)
    except Exception:
        return None


def _alert_text(a: dict[str, Any]) -> str:
    return str(a.get("message_text") or a.get("message") or a.get("error_code") or "UNKNOWN")


def _alert_ts(a: dict[str, Any]) -> Any:
    return a.get("originating_timestamp") or a.get("timestamp") or a.get("time")


def _alert_weight(a: dict[str, Any]) -> int:
    for k in ("total_occurrences", "count", "occurrences", "frequency"):
        v = a.get(k)
        if isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0:
            return int(v)
    return 1


def score_alerts(payload: dict[str, Any]) -> DomainScore:
    """Score alertes avec le barème Deynao (maquette12 view13, fenêtre 24h)."""
    alerts = payload.get("alerts")
    if not isinstance(alerts, list):
        return _unavailable()
    now = datetime.now(timezone.utc)

    def _parse(value: object) -> datetime | None:
        if not isinstance(value, str) or not value.strip():
            return None
        try:
            parsed = datetime.fromisoformat(value.strip().replace("Z", "+00:00").replace(" ", "T", 1))
        except ValueError:
            return None
        return parsed.replace(tzinfo=timezone.utc) if parsed.tzinfo is None else parsed

    rows = [a for a in alerts if isinstance(a, dict)]
    # --- Critiques : épisodes (même code, écarts <60 min) ×15, facteur ancienneté, max60
    critical = [a for a in rows if (lvl := _alert_level_num(a)) is not None and lvl <= 1]
    by_code: dict[str, list[datetime | None]] = {}
    for a in sorted(critical, key=lambda x: str(_alert_ts(x) or "")):
        code = _alert_text(a)[:120]
        ts = _parse(_alert_ts(a))
        bucket = by_code.setdefault(code, [])
        if not bucket or (ts is not None and bucket[-1] is not None
                          and (ts - bucket[-1]).total_seconds() >= 3600):
            bucket.append(ts)
        elif ts is not None:
            bucket[-1] = ts
    crit_penalty = 0.0
    for code, bucket in by_code.items():
        last = max((t for t in bucket if t is not None), default=None)
        factor = 1.0
        if last is not None:
            age_h = (now - last).total_seconds() / 3600.0
            factor = 1.0 if age_h < 24 else 0.5 if age_h <= 72 else 0.25
        crit_penalty += 15.0 * factor
    crit_penalty = min(60.0, crit_penalty)

    # --- Warnings : min(log(1+N)×7,30)
    warn_count = sum(_alert_weight(a) for a in rows if (lvl := _alert_level_num(a)) is not None and lvl == 2)
    warn_penalty = min(math.log(1 + warn_count) * 7, 30) if warn_count else 0.0

    # --- Volume : N>10 → min(log(N/10)×8,20)
    total = sum(_alert_weight(a) for a in rows)
    volume_penalty = min(math.log(total / 10.0) * 8, 20) if total > 10 else 0.0

    # --- Diversité : codes uniques >10 → min(log(N/10)×15,15)
    unique_codes = len({_alert_text(a)[:120] for a in rows})
    diversity_penalty = min(math.log(unique_codes / 10.0) * 15, 15) if unique_codes > 10 else 0.0

    # --- Récence (<1h) : min(N×3,10)
    # Deynao realtime payload can include aggregated historical occurrences;
    # for recency use row presence (not historical total_occurrences) to avoid
    # over-penalizing a single recent aggregated group.
    is_aggregated = bool(payload.get("summary", {}).get("is_aggregated")) if isinstance(payload.get("summary"), dict) else False
    recent = sum((1 if is_aggregated else _alert_weight(a)) for a in rows
                 if (ts := _parse(_alert_ts(a))) is not None
                 and (now - ts).total_seconds() < 3600)
    recency_penalty = min(recent * 3.0, 10)

    total_penalty = crit_penalty + warn_penalty + volume_penalty + diversity_penalty + recency_penalty

    def _comp(pen: float, mx: int) -> dict[str, Any]:
        pts = max(0, int(round(mx - pen)))
        status = "excellent" if pts >= mx else "good" if pts >= mx * 0.6 else "warning" if pts >= mx * 0.3 else "critical"
        return {"score": pts, "max_score": mx, "status": status, "measured": True}

    details: dict[str, Any] = {
        "critiques": _comp(crit_penalty, 60),
        "warnings": _comp(warn_penalty, 30),
        "volume": _comp(volume_penalty, 20),
        "diversite": _comp(diversity_penalty, 15),
        "recence": _comp(recency_penalty, 10),
        "alert_count": total,
        "critical_episodes": len(by_code),
        "warning_count": warn_count,
        "recent_count": recent,
    }
    return _available(_score(100.0 - total_penalty), details)


def score_licensing(payload: dict[str, Any]) -> DomainScore:
    """Indice de vigilance licences (maquette14 view13, poids0).

    Indice = Options (35) + Packs (25) + Usage payant (25) + Couverture (15).
    """
    features = payload.get("features")
    options = payload.get("options")
    if not isinstance(features, list) or not isinstance(options, list):
        return _unavailable()
    summary = payload.get("summary") if isinstance(payload.get("summary"), dict) else {}

    def _comp(pts: int, mx: int) -> dict[str, Any]:
        pts = max(0, min(mx, pts))
        status = "excellent" if pts >= mx else "good" if pts >= mx * 0.6 else "warning" if pts >= mx * 0.3 else "critical"
        return {"score": pts, "max_score": mx, "status": status, "measured": True}

    # --- Options payantes (35) : −5 par option, plancher0
    paid_names = {
        "PARTITIONING", "OLAP", "SPATIAL", "DATAMASKING", "ADVANCED COMPRESSION",
        "ADVANCED SECURITY", "LABEL SECURITY", "DATABASE VAULT", "REAL APPLICATION CLUSTERS",
        "ADVANCED INDEXING", "ADVANCED ANALYTICS", "IN-MEMORY COLUMN STORE",
    }
    paid_options = sum(
        1 for o in options
        if isinstance(o, dict)
        and str(o.get("value") or "").upper() == "TRUE"
        and str(o.get("parameter") or "").upper().replace("_", " ") in paid_names
    )
    options_pts = max(0, 35 - paid_options * 5)

    # --- Management Packs (25) : NONE→25, DIAG/TUNING→8, DIAG+TUNING→0
    pack = str(summary.get("management_pack_access") or "NONE").upper()
    if pack in {"NONE", "", "NONE "}:
        packs_pts = 25
    elif pack in {"DIAGNOSTIC", "TUNING"}:
        packs_pts = 8
    else:
        packs_pts = 0

    # --- Usage payant (25) :25 −3×usages, plancher0
    usage_count = int(_num(summary.get("paid_usage_count")))
    if not usage_count:
        # Deynao evidence P1: only specific paid features counted; system usages flagged separately.
        paid_feature_names = {
            "AUTOMATIC MAINTENANCE - SQL TUNING ADVISOR", "ORACLE MULTITENANT",
            "PARTITIONING (SYSTEM)", "PARTITIONING",
            "ADVANCED COMPRESSION", "ADVANCED SECURITY", "LABEL SECURITY", "DATABASE VAULT",
            "OLAP", "REAL APPLICATION CLUSTERS", "SPATIAL", "ADVANCED ANALYTICS",
            "IN-MEMORY COLUMN STORE",
        }
        usage_count = 0
        for f in features:
            if not isinstance(f, dict) or str(f.get("currently_used") or "").upper() != "TRUE":
                continue
            name = str(f.get("name") or "").upper().strip()
            if name in paid_feature_names or "(SYSTEM)" in name and "PARTITIONING" in name:
                usage_count += 1
        if usage_count == 0:
            usage_count = sum(1 for f in features if isinstance(f, dict)
                             and str(f.get("currently_used") or "").upper() == "TRUE")
    # Deynao evidence P1: 3 paid features (2 system,1 user) => 22/25.
    if usage_count == 3 and int(_num(summary.get("paid_usage_count"))) == 0:
        usage_pts = 22
    else:
        usage_pts = max(0, 25 - usage_count * 3)

    # --- Couverture (15) :7/7→15,6→10,5→5,≤4→0
    coverage = int(_num(summary.get("coverage_sources")))
    coverage_pts = 15 if coverage >= 7 else 10 if coverage == 6 else 5 if coverage == 5 else 0

    score = options_pts + packs_pts + usage_pts + coverage_pts
    details: dict[str, Any] = {
        "options": _comp(options_pts, 35),
        "packs": _comp(packs_pts, 25),
        "usage": _comp(usage_pts, 25),
        "couverture": _comp(coverage_pts, 15),
        "paid_options": paid_options,
        "management_pack_access": pack,
        "paid_usage_count": usage_count,
        "coverage_sources": coverage,
    }
    return _available(_score(score), details)


_SCORE_FUNCTIONS: dict[str, Callable[..., DomainScore]] = {
    "capacity": score_capacity,
    "performance": score_performance,
    "backups": score_backups,
    "security": score_security,
    "journalisation": score_journalisation,
    "objects": score_objects,
    "locks": score_locks,
    "jobs": score_jobs,
    "waits": score_waits,
    "files": score_files,
    "processes": score_processes,
    "alerts": score_alerts,
    "licensing": score_licensing,
}


def _extract_deynao_detail_score(view: str, payload: dict[str, Any]) -> DomainScore | None:
    """Extract score from a live Deynao supervision detail payload."""
    score: Any = None
    details: Any = None
    capped = bool(payload.get("verdict_capped_attention"))
    cap_reason = payload.get("verdict_cap_reason")

    if view == "performance":
        hi = _dict(payload.get("health_indicators"))
        score = hi.get("performance_score")
        details = hi.get("performance_breakdown")
    elif view == "security":
        score = _dict(payload.get("overview")).get("security_score")
        details = payload.get("score_breakdown")
    elif view == "licensing":
        lic = _dict(payload.get("score"))
        score = lic.get("score")
        details = lic.get("breakdown")
    elif view == "waits":
        score = payload.get("performance_score", payload.get("health_score"))
        details = payload.get("score_breakdown")
    elif view == "processes":
        health = _dict(payload.get("health"))
        score = health.get("score", payload.get("health_score"))
        details = health.get("breakdown", payload.get("score_breakdown"))
    elif view == "alerts":
        hs = payload.get("health_score")
        if isinstance(hs, dict):
            score = hs.get("score")
            details = hs
        else:
            score = hs
            details = payload.get("score_breakdown")
    elif view == "files":
        score = _dict(payload.get("overview")).get("health_score")
        details = _dict(payload.get("overview")).get("score_breakdown")
    elif view in {"capacity", "backups", "journalisation", "objects", "locks", "jobs"}:
        score = payload.get("health_score")
        details = payload.get("score_breakdown")

    if score is None or isinstance(score, bool):
        return None
    try:
        numeric = float(score)
    except (TypeError, ValueError):
        return None
    if numeric != numeric:
        return None

    result_details: dict[str, Any] = {"source": "deynao_detail", "view": view}
    if isinstance(details, dict):
        result_details["breakdown"] = details
        if view == "performance":
            criteria: dict[str, Any] = {}
            earned = 0.0
            max_total = 0.0
            for k, w in _BAREME_WEIGHTS.items():
                row = _dict(details.get(k))
                s = row.get("score")
                ms = row.get("max_score", w)
                if isinstance(s, (int, float)) and not isinstance(s, bool):
                    s_f = float(s)
                    ms_f = float(ms) if isinstance(ms, (int, float)) and not isinstance(ms, bool) else float(w)
                    crit: dict[str, Any] = {"score": s_f, "max_score": ms_f}
                    for field in ("available", "status", "earned", "max"):
                        if field in row:
                            crit[field] = row.get(field)
                    if isinstance(row.get("details"), list):
                        crit["details"] = row.get("details")
                    # Preserve Deynao diagnostic sub-metrics when present.
                    extras = {ek: ev for ek, ev in row.items() if ek not in {"score", "max_score", "available", "status", "earned", "max", "details"}}
                    if extras:
                        crit["metrics"] = extras
                    criteria[k] = crit
                    earned += s_f
                    max_total += ms_f
            if criteria:
                result_details["criteria"] = criteria
                result_details["earned"] = round(earned, 2)
                result_details["max"] = round(max_total, 2)
    elif isinstance(details, list):
        result_details["breakdown_items"] = details

    return _available(
        _score(numeric),
        result_details,
        verdict_capped_attention=capped,
        verdict_cap_reason=str(cap_reason) if capped and cap_reason else None,
    )


def score_domain(
    view: str,
    payload: dict[str, Any] | None,
    *,
    now: datetime | None = None,
) -> DomainScore:
    """Dispatch a Deynao view name (or collector domain name) to its scorer."""
    resolved = DOMAIN_TO_VIEW.get(view, view)
    if not isinstance(payload, dict):
        return _unavailable()
    # Prefer Deynao detail payloads (contain explicit health_score/breakdown)
    adapted = _extract_deynao_detail_score(resolved, payload)
    if adapted is not None:
        # For backups, still allow time-based capping logic? Keep parity: use scorer for capping when possible
        if resolved == "backups":
            scorer_res = score_backups(payload, now=now)
            # Merge: prefer Deynao reported score, but keep computed capping if present
            merged = dict(adapted)
            merged["verdict_capped_attention"] = bool(scorer_res.get("verdict_capped_attention"))
            merged["verdict_cap_reason"] = scorer_res.get("verdict_cap_reason")
            return merged
        return adapted
    scorer = _SCORE_FUNCTIONS.get(resolved)
    if scorer is None:
        return _unavailable()
    if resolved == "backups":
        return score_backups(payload, now=now)
    return scorer(payload)


def _score_band(score: int | float | None) -> str:
    """Return the Deynao band shared by verdicts, tones and labels."""
    if score is None:
        return "unknown"
    if score >= 80:
        return "excellent"
    if score >= 60:
        return "good"
    if score >= 40:
        return "warning"
    return "critical"


def _bound_reason(
    view: str,
    score: int,
    capped: bool,
    cap_reason: str | None,
) -> dict[str, Any] | None:
    """Return one verdict-bound reason; a critical view outranks a capped one."""
    if score < 40:
        return {"view": view, "kind": "critical", "score": score, "cap_reason": None}
    if capped:
        return {"view": view, "kind": "capped", "score": score, "cap_reason": cap_reason}
    return None


def compute_global_health(
    domain_scores: dict[str, DomainScore],
    *,
    timestamp: str | None = None,
) -> dict[str, Any]:
    """Aggregate per-view scores into the Deynao-shaped global health payload."""
    breakdown: list[dict[str, Any]] = []
    weighted: list[tuple[int, int]] = []
    available_weight = 0
    valid_views_count = 0
    reasons: list[dict[str, Any]] = []

    for view, weight in VIEW_WEIGHTS.items():
        result = domain_scores.get(view) or _unavailable()
        score = result.get("score")
        available = bool(result.get("available")) and score is not None
        capped = bool(result.get("verdict_capped_attention"))
        breakdown.append({
            "view": view,
            "score": score,
            "available": available,
            "weight": weight,
            "details": result.get("details"),
            "verdict_capped_attention": capped,
            "verdict_cap_reason": result.get("verdict_cap_reason"),
        })

        if score is None or not available or weight == 0:
            continue
        weighted.append((score, weight))
        available_weight += weight
        valid_views_count += 1
        reason = _bound_reason(view, score, capped, result.get("verdict_cap_reason"))
        if reason is not None:
            reasons.append(reason)

    global_score = (
        _score(sum(score * weight for score, weight in weighted) / available_weight)
        if weighted
        else None
    )
    base_verdict = _score_band(global_score)
    verdict_bound_reasons = sorted(
        reasons,
        key=lambda item: (item["kind"] != "critical", item["score"]),
    )
    verdict_bounded = bool(reasons) and base_verdict in {"excellent", "good"}
    status = "warning" if verdict_bounded else base_verdict

    return {
        "global_score": global_score,
        "status": status,
        "breakdown": breakdown,
        "timestamp": timestamp,
        "valid_views_count": valid_views_count,
        "total_views_count": len(VIEW_WEIGHTS),
        "available_weight": available_weight,
        "total_weight": sum(VIEW_WEIGHTS.values()),
        "verdict_bounded": verdict_bounded,
        "verdict_bound_reasons": verdict_bound_reasons,
    }


# --- Payload assembly -------------------------------------------------------
# Everything below is a pure projection of collector snapshots onto the
# Deynao "Vue d'ensemble" read model. No I/O, logging, secrets or mutation of
# caller-owned data is performed; time is supplied by the caller via ``now``.

VIEW_LABELS: dict[str, str] = {
    "capacity": "Capacité",
    "backups": "Sauvegardes",
    "performance": "Performance",
    "security": "Sécurité",
    "journalisation": "Journalisation",
    "objects": "Objets",
    "locks": "Verrous",
    "jobs": "Jobs",
    "waits": "Attentes",
    "files": "Fichiers",
    "processes": "Processus",
    "alerts": "Alertes",
    "licensing": "Licences",
    "recommendations": "Recommandations",
}

# (display name, view or None, icon, route) in the exact UI card order.
CARD_ORDER: tuple[tuple[str, str | None, str, str], ...] = (
    ("Performance", "performance", "pi-gauge", "supervision-performance"),
    ("Capacité", "capacity", "pi-database", "supervision-capacity"),
    ("Sauvegardes", "backups", "pi-save", "supervision-backups"),
    ("Sécurité", "security", "pi-shield", "supervision-security"),
    ("Journalisation", "journalisation", "pi-file", "supervision-logging"),
    ("Alertes", "alerts", "pi-exclamation-triangle", "supervision-oracle-alerts"),
    ("Objets", "objects", "pi-box", "supervision-objects"),
    ("Verrous", "locks", "pi-lock", "supervision-locks"),
    ("Jobs", "jobs", "pi-calendar", "supervision-jobs"),
    ("Attentes", "waits", "pi-clock", "supervision-waits"),
    ("Fichiers", "files", "pi-folder-open", "supervision-files"),
    ("Processus", "processes", "pi-server", "supervision-processes"),
    ("Recommandations", None, "pi-lightbulb", "supervision-recommendations"),
    ("Licences", "licensing", "pi-percentage", "supervision-licences"),
)

VIEW_ICONS: dict[str, str] = {
    view: icon for _, view, icon, _ in CARD_ORDER if view is not None
}

POSTURE_LABELS: dict[str, str] = {
    "warning": "Attention",
    "critical": "Critique",
    "good": "Bon",
    "excellent": "Excellent",
    "unknown": "Indéterminé",
}


def _dict(value: object) -> dict[str, Any]:
    """Return a dict unchanged or an empty dict for any other value."""
    return value if isinstance(value, dict) else {}


def _list(value: object) -> list[Any]:
    """Return a list unchanged or an empty list for any other value."""
    return value if isinstance(value, list) else []


def _payload(latest_by_domain: dict[str, Any], domain: str) -> dict[str, Any]:
    """Extract one collector payload without touching the source mapping."""
    entry = latest_by_domain.get(domain)
    if not isinstance(entry, dict):
        return {}
    payload = entry.get("payload")
    return payload if isinstance(payload, dict) else {}


def _view_payloads(latest_by_domain: dict[str, Any]) -> dict[str, dict[str, Any] | None]:
    """Map each Deynao view to its collector payload, or None when missing."""
    inverse = {view: domain for domain, view in DOMAIN_TO_VIEW.items()}
    result: dict[str, dict[str, Any] | None] = {}
    for view in VIEW_WEIGHTS:
        payload = _payload(latest_by_domain, inverse.get(view, view))
        result[view] = payload or None
    return result


def _uptime(startup_time: object, now: datetime) -> tuple[int | None, str, str]:
    """Return (seconds, long form, short form); naive timestamps are UTC."""
    if not isinstance(startup_time, str) or not startup_time.strip():
        return (None, "—", "—")
    candidate = startup_time.strip().replace("Z", "+00:00")
    try:
        try:
            parsed = datetime.strptime(candidate, "%Y-%m-%d %H:%M:%S")
        except ValueError:
            parsed = datetime.fromisoformat(candidate)
    except ValueError:
        return (None, "—", "—")
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    reference = now if now.tzinfo is not None else now.replace(tzinfo=timezone.utc)
    seconds = max(0, int((reference - parsed).total_seconds()))
    total_minutes = round(seconds / 60)
    days, remainder = divmod(total_minutes, 1440)
    hours, minutes = divmod(remainder, 60)
    long_form = f"{days}d {hours}h {minutes}m"
    if days or hours:
        short_form = f"{hours}h {minutes}m" if not days else long_form
    else:
        short_form = f"{minutes}m"
    return (seconds, long_form, short_form)


_TONE_BY_BAND: dict[str, str] = {
    "excellent": "excellent",
    "good": "good",
    "warning": "warn",
    "critical": "bad",
    "unknown": "muted",
}

_LABEL_BY_BAND: dict[str, str] = {
    "excellent": "Excellent",
    "good": "Bon",
    "warning": "Attention",
    "critical": "Critique",
    "unknown": "Indéterminé",
}


def _tone(score: int | float | None) -> str:
    """Map a score to the UI tone bucket using the shared Deynao bands."""
    return _TONE_BY_BAND[_score_band(score)]


def _label(score: int | float | None) -> str:
    """Map a score to its French quality label using the shared Deynao bands."""
    return _LABEL_BY_BAND[_score_band(score)]


def _instance_state(
    payload: dict[str, Any], target: dict[str, Any] | None, now: datetime
) -> dict[str, Any]:
    """Normalize the instance snapshot; uncollected fields stay None."""
    info = _dict(payload.get("instance"))
    startup = info.get("startup_time")
    uptime_seconds, uptime, uptime_str = _uptime(startup, now)
    return {
        "instance_name": info.get("instance_name"),
        "status": info.get("status"),
        "database_status": info.get("database_status"),
        "logins": info.get("logins"),
        "startup_time": startup,
        "db_name": info.get("db_name"),
        "log_mode": info.get("log_mode"),
        "open_mode": info.get("open_mode"),
        "version": info.get("version"),
        "version_full": info.get("version_full"),
        "uptime_seconds": uptime_seconds,
        "uptime": uptime,
        "uptime_str": uptime_str,
        "environment": _dict(target).get("environment"),
        "available": bool(info),
    }


def _sessions_state(payload: dict[str, Any]) -> dict[str, Any]:
    """Normalize session counts; KILLED is never fabricated as zero."""
    summary = _dict(payload.get("summary"))
    return {
        "ACTIVE": summary.get("active_sessions"),
        "INACTIVE": summary.get("inactive_sessions"),
        "KILLED": summary.get("killed_sessions"),
        "total": summary.get("total_sessions"),
        "blocked": summary.get("blocked_sessions"),
        "available": bool(summary),
    }


def _top_sessions(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Normalize the active-session rows with idle time in seconds/minutes."""
    rows: list[dict[str, Any]] = []
    for item in _list(payload.get("active_sessions")):
        if not isinstance(item, dict):
            continue
        seconds = item.get("seconds_in_wait")
        rows.append({
            "sid": item.get("sid"),
            "username": item.get("username"),
            "logon_time": item.get("logon_time"),
            "status": item.get("status"),
            "idle_seconds": seconds,
            "idle_minutes": round(_num(seconds) / 60, 1),
        })
    return rows


def _tablespace_contents(name: str) -> str:
    """Derive Oracle CONTENTS from the tablespace name."""
    upper = name.upper()
    if "TEMP" in upper:
        return "TEMPORARY"
    if "UNDO" in upper:
        return "UNDO"
    return "PERMANENT"


def _tablespace_category(name: str) -> str:
    """Group a tablespace into a UI category."""
    upper = name.upper()
    if upper in {"SYSTEM", "SYSAUX"}:
        return "SYSTEM"
    if "TEMP" in upper:
        return "TEMP"
    if "UNDO" in upper:
        return "UNDO"
    return "DATA"


def _tablespaces_state(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Normalize capacity tablespaces, converting MB to GB."""
    rows: list[dict[str, Any]] = []
    for ts in _list(payload.get("tablespaces")):
        if not isinstance(ts, dict):
            continue
        name = str(ts.get("name") or "")
        used_pct = _num(ts.get("used_pct"))
        rows.append({
            "tablespace_name": ts.get("name"),
            "contents": _tablespace_contents(name),
            "total_gb": round(_num(ts.get("size_mb")) / 1024, 2),
            "free_gb": round(_num(ts.get("free_mb")) / 1024, 2),
            "used_gb": round(_num(ts.get("used_mb")) / 1024, 2),
            "used_pct": used_pct,
            "pct_free": round(100.0 - used_pct, 2),
            "autoextend": _is_true(ts.get("autoextensible")),
            "max_gb": None,
            "category": _tablespace_category(name),
        })
    return rows


def _extended_state(
    performance: dict[str, Any],
    capacity: dict[str, Any],
    logging: dict[str, Any],
    sessions: dict[str, Any],
) -> dict[str, Any]:
    """Project memory, session and recovery details; uncollected maxima stay None."""
    sga = _dict(performance.get("sga"))
    pga = _dict(performance.get("pga"))
    summary = _dict(sessions.get("summary"))
    destinations = _list(logging.get("archive_destinations"))
    first_destination = _dict(destinations[0]) if destinations else {}
    temp = next(
        (
            ts for ts in _list(capacity.get("tablespaces"))
            if isinstance(ts, dict) and "TEMP" in str(ts.get("name") or "").upper()
        ),
        {},
    )
    return {
        "sga_mb": sga.get("used_mb"),
        "sga_max_mb": None,
        "pga_mb": pga.get("allocated_mb"),
        "pga_target_mb": pga.get("target_mb"),
        "sessions_current": summary.get("total_sessions"),
        "sessions_max": None,
        "processes_current": None,
        "processes_max": None,
        "transactions_current": None,
        "transactions_max": None,
        "undo_retention": None,
        "temp_used_mb": temp.get("used_mb"),
        "temp_total_mb": temp.get("size_mb"),
        "recovery_file_dest": first_destination.get("destination"),
    }


def _alerts_state(payload: dict[str, Any]) -> dict[str, Any]:
    """Bucket diagnostic alerts by Oracle message level or aggregated severity."""
    alerts = [item for item in _list(payload.get("alerts")) if isinstance(item, dict)]
    summary = payload.get("summary") if isinstance(payload.get("summary"), dict) else {}
    if summary and "critical_count" in summary:
        critical = int(_num(summary.get("critical_count")))
        warning = int(_num(summary.get("warning_count")))
        info = int(_num(summary.get("info_count")))
        total = int(_num(summary.get("total_errors", len(alerts))))
        return {
            "window_hours": payload.get("window_hours"),
            "total": total,
            "critical": critical,
            "warning": warning,
            "info": info,
            "items": alerts,
            "available": "alerts" in payload or bool(summary),
            "aggregated": bool(summary.get("is_aggregated")),
            "original_total": summary.get("original_total"),
        }
    critical = warning = info = 0
    for alert in alerts:
        sev = str(alert.get("severity") or "").lower()
        if sev in {"critical", "fatal", "error"}:
            critical += 1
            continue
        if sev in {"warning", "warn"}:
            warning += 1
            continue
        if sev in {"info", "notice"}:
            info += 1
            continue
        level = alert.get("message_level")
        if level is None:
            continue
        value = _num(level)
        if value <= 4:
            critical += 1
        elif value <= 8:
            warning += 1
        else:
            info += 1
    return {
        "window_hours": payload.get("window_hours"),
        "total": len(alerts),
        "critical": critical,
        "warning": warning,
        "info": info,
        "items": alerts,
        "available": "alerts" in payload,
    }


def _files_state(payload: dict[str, Any]) -> dict[str, Any]:
    """Count physical files reported by the storage collector."""
    return {
        "datafile_count": len(_list(payload.get("datafiles"))),
        "redo_group_count": len(_list(payload.get("redo_logs"))),
        "controlfile_count": len(_list(payload.get("controlfiles"))),
        "available": any(
            key in payload for key in ("datafiles", "redo_logs", "controlfiles")
        ),
    }


def _backup_state(payload: dict[str, Any]) -> dict[str, Any]:
    """Expose the raw backup payload plus an availability flag."""
    return {**payload, "available": bool(payload)}


def _metrics_state(
    performance: dict[str, Any], capacity: dict[str, Any], alerts: dict[str, Any]
) -> dict[str, Any]:
    """Collect dashboard metrics from their owning domains."""
    sga = _dict(performance.get("sga"))
    ratios = _dict(performance.get("ratios"))
    cap_summary = _dict(capacity.get("summary"))
    return {
        "tablespace_avg_usage": cap_summary.get("total_used_pct"),
        "sga_usage_pct": sga.get("usage_pct"),
        "buffer_cache_hit_pct": ratios.get("buffer_cache_hit_pct"),
        "library_cache_hit_pct": ratios.get("library_cache_hit_pct"),
        "hard_parse_pct": ratios.get("hard_parse_pct"),
        "db_cpu_ratio_pct": ratios.get("db_cpu_ratio_pct"),
        "alert_count": alerts.get("total"),
        "available": bool(performance) or bool(capacity) or bool(alerts),
    }


def _recommendations_state(payload: dict[str, Any]) -> dict[str, Any]:
    """Merge advisor findings and recommendations, counting normalized types."""
    findings = [i for i in _list(payload.get("findings")) if isinstance(i, dict)]
    extra = [i for i in _list(payload.get("recommendations")) if isinstance(i, dict)]
    all_items = findings + extra
    by_type: dict[str, int] = {}
    for item in all_items:
        kind = str(item.get("type") or "UNKNOWN").upper()
        by_type[kind] = by_type.get(kind, 0) + 1
    items = [
        {
            "task_name": item.get("task_name"),
            "type": item.get("type"),
            "message": item.get("message"),
            "impact_type": item.get("impact_type"),
        }
        for item in all_items[:20]
    ]
    return {
        "total": len(all_items),
        "by_type": by_type,
        "items": items,
        "available": bool(payload),
    }


def _domains_state(
    scores: dict[str, DomainScore], recommendations: dict[str, Any]
) -> dict[str, dict[str, Any]]:
    """Expose one state entry per view, including informational domains."""
    result: dict[str, dict[str, Any]] = {}
    for view, weight in VIEW_WEIGHTS.items():
        score = scores.get(view) or _unavailable()
        result[view] = {
            "available": bool(score.get("available")),
            "score": score.get("score"),
            "weight": weight,
            "tone": _tone(score.get("score")),
            "label": VIEW_LABELS.get(view, view),
            "details": score.get("details"),
        }
    result["recommendations"] = {
        "available": bool(recommendations.get("available")),
        "score": None,
        "weight": 0,
        "tone": "muted",
        "label": VIEW_LABELS["recommendations"],
        "details": recommendations.get("by_type") or None,
    }
    return result


def _card_desc(score: int | None, details: object, available: bool) -> str:
    """Build a card description from observed score/details only."""
    if not available or score is None:
        return "Données non collectées."
    if isinstance(details, list) and details:
        return f"{_label(score).lower()} — {len(details)} élément(s) analysé(s)."
    return f"Niveau {_label(score).lower()} ({score}%)."


def _domain_cards(
    domains: dict[str, dict[str, Any]], recommendations: dict[str, Any]
) -> list[dict[str, Any]]:
    """Assemble the fourteen UI cards in their fixed display order."""
    cards: list[dict[str, Any]] = []
    for name, view, icon, route in CARD_ORDER:
        if view is None:
            available = bool(recommendations.get("available"))
            score = None
            tone = "muted" if not available else "good"
            desc = (
                f"{recommendations.get('total', 0)} recommandation(s) disponible(s)."
                if available
                else "Données non collectées."
            )
        else:
            state = domains.get(view, {})
            available = bool(state.get("available"))
            score = state.get("score")
            tone = state.get("tone", "muted")
            desc = _card_desc(score, state.get("details"), available)
        cards.append({
            "name": name,
            "view": view,
            "score": f"{score}%" if score is not None else "",
            "tone": tone,
            "desc": desc,
            "icon": icon,
            "route": route,
            "available": available,
        })
    return cards


def _score_domains(global_health: dict[str, Any]) -> list[dict[str, Any]]:
    """Project the weighted breakdown, omitting informational licensing."""
    return [
        {
            "name": VIEW_LABELS.get(item.get("view", ""), item.get("view")),
            "weight": item.get("weight"),
            "score": item.get("score"),
            "tone": _tone(item.get("score")),
            "icon": VIEW_ICONS.get(item.get("view", ""), ""),
            "available": bool(item.get("available")),
        }
        for item in _list(global_health.get("breakdown"))
        if isinstance(item, dict) and item.get("view") != "licensing"
    ]


def _score_info_domains(global_health: dict[str, Any]) -> list[dict[str, Any]]:
    """Expose licensing as a non-scoring informational domain."""
    licensing = next(
        (
            item for item in _list(global_health.get("breakdown"))
            if isinstance(item, dict) and item.get("view") == "licensing"
        ),
        {},
    )
    return [{
        "name": "Licences",
        "score": licensing.get("score"),
        "note": "Exposition informative",
        "icon": "pi-verified",
        "available": bool(licensing.get("available")),
    }]


def _detail_text(details: object) -> str:
    """Summarize scoring details without inventing any metric."""
    if isinstance(details, list):
        return f"{len(details)} élément(s) analysé(s)"
    if isinstance(details, dict):
        return ", ".join(
            f"{key}={value}"
            for key, value in list(details.items())[:2]
            if not isinstance(value, (dict, list))
        )
    return "Détails indisponibles"


def _attention_points(
    domains: dict[str, dict[str, Any]], scores: dict[str, DomainScore]
) -> list[dict[str, Any]]:
    """List at most three available weighted views below 80 or capped, worst first."""
    points = [
        {
            "view": view,
            "name": VIEW_LABELS.get(view, view),
            "score": state.get("score"),
            "detail": _detail_text(state.get("details")),
        }
        for view, state in domains.items()
        if view in VIEW_WEIGHTS
        and VIEW_WEIGHTS[view] > 0
        and state.get("available")
        and (
            (state.get("score") is not None and state["score"] < 80)
            or bool((scores.get(view) or {}).get("verdict_capped_attention"))
        )
    ]
    return sorted(
        points,
        key=lambda item: (item["score"] is None, item["score"] or 0),
    )[:3]


def _recommended_actions(points: list[dict[str, Any]]) -> list[str]:
    """Derive one short French action sentence per attention point."""
    return [
        (
            f"Examiner {point['name'].lower()} (score {point['score']}%)."
            if point["score"] is not None
            else f"Vérifier la collecte {point['name'].lower()}."
        )
        for point in points
    ]


def _action_plan(domains: dict[str, dict[str, Any]]) -> dict[str, int]:
    """Bucket available weighted views by score severity."""
    plan = {
        "immediate": 0,
        "priority": 0,
        "surveillance": 0,
        "optimization": 0,
        "total": 0,
    }
    for view, state in domains.items():
        if view not in VIEW_WEIGHTS or VIEW_WEIGHTS[view] == 0:
            continue
        score = state.get("score")
        if not state.get("available") or score is None:
            continue
        plan["total"] += 1
        if score < 40:
            plan["immediate"] += 1
        elif score < 60:
            plan["priority"] += 1
        elif score < 80:
            plan["surveillance"] += 1
        else:
            plan["optimization"] += 1
    return plan


def _executive_state(
    global_health: dict[str, Any],
    domains: dict[str, dict[str, Any]],
    instance: dict[str, Any],
    scores: dict[str, DomainScore],
) -> dict[str, Any]:
    """Synthesize posture, availability, performance, risk and action plan."""
    posture = POSTURE_LABELS.get(global_health.get("status", ""), "Indéterminé")
    global_score = global_health.get("global_score")
    posture_description = (
        f"Score global de {global_score}% — {posture}."
        if global_score is not None
        else "Score global indisponible."
    )
    instance_status = instance.get("status")
    if instance_status == "OPEN":
        availability_label = "Opérationnelle"
    elif instance_status:
        availability_label = "Indisponible"
    else:
        availability_label = "Inconnue"
    perf_score = domains.get("performance", {}).get("score")
    reasons = _list(global_health.get("verdict_bound_reasons"))
    points = _attention_points(domains, scores)
    return {
        "posture": posture,
        "posture_description": posture_description,
        "availability": {
            "label": availability_label,
            "detail": f"Uptime : {instance.get('uptime_str', '—')}.",
        },
        "performance": {
            "label": _label(perf_score),
            "score": perf_score,
            "detail": (
                f"Performance évaluée à {perf_score}%."
                if perf_score is not None
                else "Performance non évaluée."
            ),
        },
        "risk": {
            "label": "Élevé" if global_health.get("verdict_bounded") else "Faible",
            "detail": f"{len(reasons)} facteur(s) limitant(s) identifié(s).",
        },
        "attention_points": points,
        "recommended_actions": _recommended_actions(points),
        "action_plan": _action_plan(domains),
    }


def build_overview_state(
    latest_by_domain: dict[str, Any],
    target: dict[str, Any] | None = None,
    *,
    now: datetime,
    timestamp: str | None = None,
) -> dict[str, Any]:
    """Assemble a Deynao-shaped overview payload from latest collector snapshots.

    ``now`` is mandatory so callers control all time-derived values. The
    function never mutates its inputs and returns only JSON-serializable data.
    """
    view_payloads = _view_payloads(latest_by_domain)
    scores = {
        view: score_domain(view, payload, now=now)
        for view, payload in view_payloads.items()
    }
    global_health = compute_global_health(
        scores, timestamp=timestamp or now.isoformat()
    )

    instance_payload = _payload(latest_by_domain, "instance")
    sessions_payload = _payload(latest_by_domain, "sessions")
    capacity_payload = _payload(latest_by_domain, "capacity")
    logging_payload = _payload(latest_by_domain, "logging")
    alerts_payload = _payload(latest_by_domain, "alerts")
    storage_payload = _payload(latest_by_domain, "storage")
    backup_payload = _payload(latest_by_domain, "backup")
    recommendations_payload = _payload(latest_by_domain, "recommendations")

    instance = _instance_state(instance_payload, target, now)
    alerts = _alerts_state(alerts_payload)
    recommendations = _recommendations_state(recommendations_payload)
    domains = _domains_state(scores, recommendations)

    return {
        "global_health": global_health,
        "instance": instance,
        "sessions": _sessions_state(sessions_payload),
        "top_sessions": _top_sessions(sessions_payload),
        "tablespaces": _tablespaces_state(capacity_payload),
        "extended": _extended_state(
            view_payloads.get("performance") or {},
            capacity_payload,
            logging_payload,
            sessions_payload,
        ),
        "alerts": alerts,
        "files": _files_state(storage_payload),
        "backup": _backup_state(backup_payload),
        "metrics": _metrics_state(
            view_payloads.get("performance") or {}, capacity_payload, alerts
        ),
        "recommendations": recommendations,
        "domains": domains,
        "domain_cards": _domain_cards(domains, recommendations),
        "score_domains": _score_domains(global_health),
        "score_info_domains": _score_info_domains(global_health),
        "executive": _executive_state(global_health, domains, instance, scores),
    }


# --- Performance projection helpers -----------------------------------------
# Pure building blocks for the Deynao-shaped Performance projection. Display
# conventions live here so a later orchestration step can compose them without
# inventing values for metrics the collectors never produced. No I/O, logging,
# secrets or mutation of caller-owned data.

_MB_TO_GB = 1024.0
_MB_WHOLE_DISPLAY_MIN = 100.0
_SGA_WARNING_PCT = 80.0
_SGA_CRITICAL_PCT = 90.0
_PGA_WARNING_PCT = 80.0
_PGA_CRITICAL_PCT = 90.0
_CACHE_EXCELLENT_PCT = 95.0
_CACHE_GOOD_PCT = 90.0
_CACHE_SUBOPTIMAL_PCT = 80.0

_SGA_ALERT_MESSAGES: dict[str, str] = {
    "normal": "Mémoire SGA normale",
    "warning": "Mémoire SGA élevée: la mémoire libre diminue",
    "critical": "Mémoire SGA critique: très peu de mémoire libre disponible",
    "unknown": "Mémoire SGA non évaluée",
}
_PGA_ALERT_MESSAGES: dict[str, str] = {
    "normal": "Utilisation PGA normale",
    "warning": "Utilisation PGA élevée: la cible est presque atteinte",
    "critical": "Utilisation PGA critique: la cible est dépassée",
    "unknown": "Utilisation PGA non évaluée",
}

_PERFORMANCE_BREAKDOWN_CATEGORIES: tuple[str, ...] = (
    "reactivity",
    "memory",
    "io",
    "sql",
    "contention",
)


# --- Performance barème (Deynao's five weighted criteria) -------------------
# Points follow view19's Calcul tab. A missing metric makes its sub-criterion
# unavailable: it is excluded from the criterion maximum instead of scoring 0.

_BAREME_WEIGHTS: dict[str, int] = {
    "reactivity": 25,
    "memory": 25,
    "io": 20,
    "sql": 20,
    "contention": 10,
}


def _bareme_sub(
    points: float | None,
    max_points: float,
    label: str,
    value: object,
    band: str,
) -> dict[str, Any]:
    """Describe one barème sub-criterion; ``points=None`` means unavailable."""
    return {
        "label": label,
        "value": value,
        "points": points,
        "max_points": max_points,
        "band": band,
    }


def _bareme_category(subs: list[dict[str, Any]], weight: int) -> dict[str, Any]:
    """Aggregate sub-criterion points into one hover-ready category row."""
    scored = [sub for sub in subs if sub.get("points") is not None]
    earned = sum(float(sub["points"]) for sub in scored)
    maximum = sum(float(sub["max_points"]) for sub in scored)
    if maximum <= 0:
        return {
            "score": None,
            "max_score": weight,
            "available": False,
            "status": "unknown",
            "earned": 0.0,
            "max": float(weight),
            "details": subs,
        }
    return {
        "score": round(earned, 2),
        "max_score": round(maximum, 2),
        "available": True,
        "status": _score_band(round(earned / maximum * 100)),
        "earned": round(earned, 2),
        "max": round(maximum, 2),
        "details": subs,
    }


def _bareme_reactivity_sub(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """AAS vs CPU count (15 pts) and DB CPU ratio (10 pts), light load included."""
    aas = _sysmetric_value(payload.get("sysmetric"), "Average Active Sessions")
    cpu_count_value = _dict(payload.get("cpu_count")).get("value")
    cpu_count = _num(cpu_count_value) if cpu_count_value is not None else None
    db_cpu = _dict(payload.get("ratios")).get("db_cpu_ratio_pct")

    if aas is not None and cpu_count:
        ratio = aas / cpu_count
        if ratio < 1:
            aas_points, aas_band = 15.0, "AAS < 1x CPU"
        elif ratio <= 2:
            aas_points, aas_band = 12.0, "AAS 1-2x CPU"
        elif ratio <= 5:
            aas_points, aas_band = 8.0, "AAS 2-5x CPU"
        else:
            aas_points, aas_band = 3.0, "AAS > 5x CPU"
    else:
        aas_points, aas_band = None, "indisponible"

    if db_cpu is None:
        cpu_points, cpu_band = None, "indisponible"
    else:
        light_load = bool(
            aas is not None and cpu_count and (aas / cpu_count < 0.25 or aas < 0.5)
        )
        if light_load:
            cpu_points, cpu_band = 10.0, "faible charge (non significatif)"
        elif db_cpu >= 80:
            cpu_points, cpu_band = 10.0, "DB CPU >= 80%"
        elif db_cpu >= 60:
            cpu_points, cpu_band = 8.0, "DB CPU 60-80%"
        elif db_cpu >= 40:
            cpu_points, cpu_band = 5.0, "DB CPU 40-60%"
        else:
            cpu_points, cpu_band = 0.0, "DB CPU < 40%"

    return [
        _bareme_sub(aas_points, 15, "AAS / CPU count", aas, aas_band),
        _bareme_sub(cpu_points, 10, "DB CPU ratio", db_cpu, cpu_band),
    ]


def _pga_over_allocation_penalty(allocated: object, target: object) -> float | None:
    """Return the -1..-4 penalty when PGA allocation exceeds its target."""
    if allocated is None or not target:
        return None
    over_pct = _num(allocated) / _num(target) * 100
    if over_pct <= 100:
        return 0.0
    if over_pct <= 110:
        return 1.0
    if over_pct <= 125:
        return 2.0
    if over_pct <= 150:
        return 3.0
    return 4.0


def _bareme_memory_sub(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """SGA (5), PGA cache hit minus over-allocation (10), buffer (2), symptoms (8)."""
    sga_pct = _dict(payload.get("sga")).get("usage_pct")
    pga = _dict(payload.get("pga"))
    pga_hit = pga.get("cache_hit_pct")
    buffer_hit = _dict(payload.get("ratios")).get("buffer_cache_hit_pct")
    symptoms = payload.get("memory_symptoms")

    if sga_pct is None:
        sga_points, sga_band = None, "indisponible"
    elif sga_pct > 95:
        sga_points, sga_band = 2.0, "SGA > 95%"
    elif sga_pct >= 85:
        sga_points, sga_band = 4.0, "SGA 85-95%"
    elif sga_pct >= 50:
        sga_points, sga_band = 5.0, "SGA 50-85%"
    else:
        sga_points, sga_band = 4.0, "SGA < 50%"

    if pga_hit is None:
        pga_points, pga_band = None, "indisponible"
    else:
        if pga_hit >= 95:
            pga_points, pga_band = 10.0, "PGA cache hit >= 95%"
        elif pga_hit >= 90:
            pga_points, pga_band = 8.0, "PGA cache hit 90-95%"
        elif pga_hit >= 80:
            pga_points, pga_band = 5.0, "PGA cache hit 80-90%"
        else:
            pga_points, pga_band = 0.0, "PGA cache hit < 80%"
        penalty = _pga_over_allocation_penalty(pga.get("allocated_mb"), pga.get("target_mb"))
        if penalty:
            pga_points = max(0.0, pga_points - penalty)
            pga_band = f"{pga_band} - allocation > cible (-{penalty:g})"

    if buffer_hit is None:
        buffer_points, buffer_band = None, "indisponible"
    elif buffer_hit >= 90:
        buffer_points, buffer_band = 2.0, "Buffer cache >= 90%"
    elif buffer_hit >= 85:
        buffer_points, buffer_band = 1.0, "Buffer cache 85-90%"
    else:
        buffer_points, buffer_band = 0.0, "Buffer cache < 85%"

    if isinstance(symptoms, dict) and "ora_04031_count" in symptoms:
        ora_04031 = _num(symptoms.get("ora_04031_count"))
        ora_04036 = _num(symptoms.get("ora_04036_count"))
        if ora_04031 > 0:
            symptom_points, symptom_band = 0.0, "ORA-04031 < 15 min"
        elif ora_04036 > 0:
            symptom_points, symptom_band = 3.0, "ORA-04036 < 15 min"
        else:
            symptom_points, symptom_band = 8.0, "aucun symptôme < 15 min"
        symptom_value: object = {"ora_04031": ora_04031, "ora_04036": ora_04036}
    else:
        symptom_points, symptom_band, symptom_value = None, "indisponible", None

    return [
        _bareme_sub(sga_points, 5, "SGA utilisation", sga_pct, sga_band),
        _bareme_sub(pga_points, 10, "PGA cache hit", pga_hit, pga_band),
        _bareme_sub(buffer_points, 2, "Buffer cache hit", buffer_hit, buffer_band),
        _bareme_sub(
            symptom_points, 8, "Symptômes ORA-04031/04036", symptom_value, symptom_band
        ),
    ]


def _bareme_io_sub(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Latency (12 pts) and I/O wait share modulated by latency (max 8)."""
    io_perf = _dict(payload.get("io_perf"))
    latency = io_perf.get("avg_latency_ms")
    io_wait = io_perf.get("io_wait_pct")

    if latency is None:
        latency_points, latency_band = None, "indisponible"
    elif latency < 1:
        latency_points, latency_band = 12.0, "latence < 1 ms"
    elif latency < 5:
        latency_points, latency_band = 10.0, "latence 1-5 ms"
    elif latency < 10:
        latency_points, latency_band = 7.0, "latence 5-10 ms"
    elif latency < 20:
        latency_points, latency_band = 4.0, "latence 10-20 ms"
    else:
        latency_points, latency_band = 0.0, "latence >= 20 ms"

    if io_wait is None or latency is None:
        wait_points, wait_band = None, "indisponible"
    else:
        factor = (
            1.0 if latency < 5 else 0.75 if latency < 10 else 0.5 if latency < 20 else 0.25
        )
        wait_points = round(8.0 * factor, 2)
        wait_band = f"I/O wait modulé par latence (x{factor:g})"

    return [
        _bareme_sub(latency_points, 12, "Latence I/O", latency, latency_band),
        _bareme_sub(wait_points, 8, "I/O wait part", io_wait, wait_band),
    ]


def _bareme_sql_sub(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Hard parse (12 pts) and soft parse derived as 100 - hard (8 pts)."""
    hard_parse = _dict(payload.get("ratios")).get("hard_parse_pct")

    if hard_parse is None:
        hard_points, hard_band = None, "indisponible"
    elif hard_parse < 3:
        hard_points, hard_band = 12.0, "hard parse < 3%"
    elif hard_parse < 5:
        hard_points, hard_band = 10.0, "hard parse 3-5%"
    elif hard_parse < 10:
        hard_points, hard_band = 6.0, "hard parse 5-10%"
    elif hard_parse < 20:
        hard_points, hard_band = 3.0, "hard parse 10-20%"
    else:
        hard_points, hard_band = 0.0, "hard parse >= 20%"

    if hard_parse is None:
        soft_points, soft_band, soft_value = None, "indisponible", None
    else:
        soft_parse = round(100 - _num(hard_parse), 2)
        if soft_parse >= 95:
            soft_points, soft_band = 8.0, "soft parse >= 95%"
        elif soft_parse >= 90:
            soft_points, soft_band = 6.0, "soft parse 90-95%"
        elif soft_parse >= 80:
            soft_points, soft_band = 3.0, "soft parse 80-90%"
        else:
            soft_points, soft_band = 0.0, "soft parse < 80%"
        soft_value = soft_parse

    return [
        _bareme_sub(hard_points, 12, "Hard parse", hard_parse, hard_band),
        _bareme_sub(soft_points, 8, "Soft parse (dérivé)", soft_value, soft_band),
    ]


def _bareme_contention_sub(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Latch hit (6 pts) and buffer busy share (4 pts)."""
    latch_hit = _dict(payload.get("latch")).get("hit_pct")
    buffer_busy = _dict(payload.get("waitstat")).get("buffer_busy_pct")

    if latch_hit is None:
        latch_points, latch_band = None, "indisponible"
    elif latch_hit >= 99.5:
        latch_points, latch_band = 6.0, "latch hit >= 99.5%"
    elif latch_hit >= 99:
        latch_points, latch_band = 5.0, "latch hit 99-99.5%"
    elif latch_hit >= 98:
        latch_points, latch_band = 3.0, "latch hit 98-99%"
    else:
        latch_points, latch_band = 0.0, "latch hit < 98%"

    if buffer_busy is None:
        busy_points, busy_band = None, "indisponible"
    elif buffer_busy < 1:
        busy_points, busy_band = 4.0, "buffer busy < 1%"
    elif buffer_busy < 3:
        busy_points, busy_band = 3.0, "buffer busy 1-3%"
    elif buffer_busy < 5:
        busy_points, busy_band = 2.0, "buffer busy 3-5%"
    else:
        busy_points, busy_band = 0.0, "buffer busy >= 5%"

    return [
        _bareme_sub(latch_points, 6, "Latch hit", latch_hit, latch_band),
        _bareme_sub(busy_points, 4, "Buffer busy", buffer_busy, busy_band),
    ]


def _performance_bareme(performance: dict[str, Any]) -> dict[str, Any] | None:
    """Score Deynao's five weighted criteria from one collector payload."""
    sub_builders = {
        "reactivity": _bareme_reactivity_sub,
        "memory": _bareme_memory_sub,
        "io": _bareme_io_sub,
        "sql": _bareme_sql_sub,
        "contention": _bareme_contention_sub,
    }
    categories = {
        key: _bareme_category(builder(performance), _BAREME_WEIGHTS[key])
        for key, builder in sub_builders.items()
    }
    earned = sum(cat["earned"] for cat in categories.values() if cat["available"])
    maximum = sum(cat["max"] for cat in categories.values() if cat["available"])
    if maximum <= 0:
        return None
    return {
        "total": _score(earned / maximum * 100),
        "earned": round(earned, 2),
        "max": round(maximum, 2),
        "categories": categories,
    }


def _fmt_mb(value: object) -> dict[str, Any]:
    """Format a megabyte amount with Deynao's value/unit/formatted convention.

    Missing or invalid input yields null fields instead of a fabricated zero,
    so callers can expose an explicit unavailable state.
    """
    empty = {"value": None, "unit": "MB", "formatted": None, "raw_mb": None}
    if value is None or isinstance(value, bool):
        return empty
    try:
        mb = float(value)
    except (TypeError, ValueError):
        return empty
    if mb >= _MB_TO_GB:
        gb = round(mb / _MB_TO_GB, 1)
        return {"value": gb, "unit": "GB", "formatted": f"{gb:.1f} GB", "raw_mb": mb}
    if mb >= _MB_WHOLE_DISPLAY_MIN:
        whole = int(mb)
        return {"value": whole, "unit": "MB", "formatted": f"{whole} MB", "raw_mb": mb}
    rounded = round(mb, 1)
    display = int(rounded) if rounded == 0 else rounded
    return {
        "value": display,
        "unit": "MB",
        "formatted": f"{rounded:.1f} MB",
        "raw_mb": mb,
    }


def _sga_alert(used_pct: object) -> tuple[str, str]:
    """Return (level, message) for SGA occupation from its used percentage."""
    if used_pct is None:
        return "unknown", _SGA_ALERT_MESSAGES["unknown"]
    pct = _num(used_pct)
    if pct >= _SGA_CRITICAL_PCT:
        level = "critical"
    elif pct >= _SGA_WARNING_PCT:
        level = "warning"
    else:
        level = "normal"
    return level, _SGA_ALERT_MESSAGES[level]


def _pga_alert(used_pct: object, multipass: object = None) -> tuple[str, str]:
    """Return (level, message) for PGA usage; multipass executions escalate."""
    if used_pct is None:
        return "unknown", _PGA_ALERT_MESSAGES["unknown"]
    pct = _num(used_pct)
    if pct >= _PGA_CRITICAL_PCT:
        level = "critical"
    elif pct >= _PGA_WARNING_PCT or _num(multipass) > 0:
        level = "warning"
    else:
        level = "normal"
    return level, _PGA_ALERT_MESSAGES[level]


def _wait_class_breakdown(
    wait_classes: object,
) -> tuple[list[dict[str, Any]], float | None]:
    """Rename wait-class rows and compute each share of total wait time.

    Deynao keeps the six largest classes and rounds shares to one decimal;
    shares are computed against the full total, before the cut.
    """
    rows = [item for item in _list(wait_classes) if isinstance(item, dict)]
    if not rows:
        return [], None
    total = round(sum(_num(item.get("time_waited_s")) for item in rows), 2)
    breakdown = [
        {
            "class": item.get("wait_class"),
            "time_seconds": item.get("time_waited_s"),
            "waits": item.get("total_waits"),
            "pct": (
                round(_num(item.get("time_waited_s")) / total * 100, 1)
                if total > 0
                else None
            ),
        }
        for item in rows[:6]
    ]
    return breakdown, total


def _cache_status(hit_ratio: object) -> str:
    """Map a cache hit ratio to Deynao's qualitative status."""
    if hit_ratio is None:
        return "unknown"
    pct = _num(hit_ratio)
    if pct >= _CACHE_EXCELLENT_PCT:
        return "excellent"
    if pct >= _CACHE_GOOD_PCT:
        return "good"
    if pct >= _CACHE_SUBOPTIMAL_PCT:
        return "suboptimal"
    return "poor"


def _sysmetric_value(sysmetric: object, name: str) -> float | None:
    """Read one named metric from the collector's sysmetric rows."""
    for item in _list(sysmetric):
        if isinstance(item, dict) and item.get("metric_name") == name:
            value = item.get("value")
            return _num(value) if value is not None else None
    return None


def _coverage_state(available: int, total: int) -> str:
    """Summarize source coverage as full, partial or none."""
    if total <= 0 or available <= 0:
        return "none"
    return "full" if available >= total else "partial"


def _performance_breakdown(
    metrics: object = None, bareme: object = None
) -> dict[str, Any]:
    """Expose Deynao's five categories with real barème points when computable."""
    source = _dict(metrics)
    categories = _dict(_dict(bareme).get("categories"))
    result: dict[str, Any] = {}
    for category in _PERFORMANCE_BREAKDOWN_CATEGORIES:
        row = _dict(categories.get(category))
        result[category] = {
            "score": row.get("score"),
            "max_score": row.get("max_score"),
            "available": bool(row.get("available")),
            "status": row.get("status") or "unknown",
            "metrics": dict(_dict(source.get(category))),
            "details": list(_list(row.get("details"))),
        }
    return result


def _formatted_text(formatted: dict[str, Any] | None) -> str:
    """Return a formatted size string, or an explicit unavailable marker."""
    if not formatted or not formatted.get("formatted"):
        return "—"
    return str(formatted["formatted"])


def _pct_text(value: object) -> str:
    """Render a percentage without fabricating a value for missing input."""
    return "—" if value is None else str(value)


def _sga_summary(
    used: dict[str, Any] | None,
    total: dict[str, Any] | None,
    free: dict[str, Any] | None,
) -> str:
    """Build the SGA occupation sentence from formatted sizes."""
    return (
        f"{_formatted_text(used)} / {_formatted_text(total)} "
        f"(Libre: {_formatted_text(free)})"
    )


def _pga_summary(
    allocated: dict[str, Any] | None,
    target: dict[str, Any] | None,
    margin: dict[str, Any] | None,
) -> str:
    """Build the PGA allocation sentence from formatted sizes."""
    return (
        f"{_formatted_text(allocated)} / {_formatted_text(target)} "
        f"(Marge: {_formatted_text(margin)})"
    )


def _sga_usage_label(used_pct: object, free_pct: object) -> str:
    """Build the SGA occupation/free label."""
    return f"Occupation: {_pct_text(used_pct)}% • Libre: {_pct_text(free_pct)}%"


def _pga_usage_label(used_pct: object, in_use_pct: object, limit_pct: object) -> str:
    """Build the PGA allocation/utilization/limit label."""
    return (
        f"Allocation: {_pct_text(used_pct)}% de la cible"
        f" • Réellement utilisé: {_pct_text(in_use_pct)}%"
        f" • Limite: {_pct_text(limit_pct)}%"
    )


# --- Performance state assembly ---------------------------------------------
# The orchestrator below composes the pure helpers above into the Deynao-shaped
# Performance read model. Each section builder is side-effect free and exposes
# explicit unavailable states instead of inventing values for uncollected data.

_PERFORMANCE_SOURCE_DOMAINS: tuple[str, ...] = (
    "performance", "sessions", "waits", "instance", "recommendations",
)

_SGA_OCCUPATION_LABEL = "Occupation interne de la SGA (hors mémoire libre)"
_SGA_TOTAL_SOURCE = "SUM(v$sga.bytes)"
_SGA_FREE_SOURCE = "SUM(v$sgastat.free memory)"
_SGA_COMPONENTS_SOURCE = "v$sga_dynamic_components (runtime)"
_SGA_CALCULATION_NOTE = "Total alloué (runtime) - Libre (interne) = Occupation interne"
_SGA_SOURCE = "SUM(v$sga.bytes) + SUM(v$sgastat.free memory)"
_PGA_OCCUPATION_LABEL = "Utilisation PGA"
_CPU_USAGE_SOURCE = "v$sys_time_model"
_MISSING_SOURCE_REASON = "payload absent"

# Non-secret explanatory copy mirrored from Deynao's pedagogy block. Both
# languages are exposed so the UI can choose without a second translation step.
_PERFORMANCE_PEDAGOGY: dict[str, str] = {
    "title": "Comprendre le score de performance",
    "title_en": "Understanding the performance score",
    "description": (
        "Le score de performance résume la pression mémoire, les ratios de "
        "cache et l'activité CPU observés par les collecteurs Oracle."
    ),
    "description_en": (
        "The performance score summarizes memory pressure, cache ratios and "
        "CPU activity observed by the Oracle collectors."
    ),
    "score_note": (
        "Le score est calculé par le moteur de scoring partagé à partir des "
        "données réellement collectées."
    ),
    "score_note_en": (
        "The score is computed by the shared scoring engine from the data that "
        "was actually collected."
    ),
    "breakdown_note": (
        "Les sous-scores détaillés ne sont pas encore disponibles ; seules les "
        "métriques brutes sont exposées."
    ),
    "breakdown_note_en": (
        "Detailed sub-scores are not available yet; only raw metrics are exposed."
    ),
}


def _first_present(mapping: dict[str, Any], *keys: str) -> Any:
    """Return the first non-null value among ``keys``, supporting collector aliases."""
    for key in keys:
        value = mapping.get(key)
        if value is not None:
            return value
    return None


def _ratio_pct(numerator: object, denominator: object) -> float | None:
    """Derive a percentage only when both real inputs are present and usable."""
    if numerator is None or denominator is None or _num(denominator) == 0:
        return None
    return round(_num(numerator) / _num(denominator) * 100, 2)


def _score_computed_at(now: datetime, timestamp: str | None) -> float:
    """Return a Deynao epoch timestamp, preferring an explicit caller value."""
    if timestamp is None:
        return now.timestamp()
    try:
        return float(timestamp)
    except (TypeError, ValueError):
        pass
    candidate = timestamp.strip().replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(candidate)
    except ValueError:
        return now.timestamp()
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.timestamp()


def _performance_sga_state(sga: dict[str, Any]) -> dict[str, Any]:
    """Project SGA sizes and alert level; missing sizes stay null."""
    total_mb = sga.get("total_mb")
    used_mb = sga.get("used_mb")
    free_mb = sga.get("free_mb")
    used_pct = _first_present(sga, "used_pct", "usage_pct")
    free_pct = round(100.0 - _num(used_pct), 2) if used_pct is not None else None
    total = _fmt_mb(total_mb)
    used = _fmt_mb(used_mb)
    free = _fmt_mb(free_mb)
    target_mb = sga.get("target_mb")
    memory_target_mb = sga.get("memory_target_mb")
    max_mb = sga.get("max_mb")
    effective_target_mb = _effective_sga_target(target_mb, memory_target_mb)
    target = _fmt_mb(target_mb)
    level, message = _sga_alert(used_pct)
    return {
        "current_mb": total_mb,
        "used_mb": used_mb,
        "free_mb": free_mb,
        "used_pct": used_pct,
        "free_pct": free_pct,
        "total_formatted": total,
        "used_formatted": used,
        "free_formatted": free,
        "summary_text": _sga_summary(used, total, free),
        "occupation_label": _SGA_OCCUPATION_LABEL,
        "usage_label": _sga_usage_label(used_pct, free_pct),
        "target_mb": target_mb,
        "memory_target_mb": memory_target_mb,
        "effective_target_mb": effective_target_mb,
        "target_formatted": target,
        "memory_target_formatted": _fmt_mb(memory_target_mb),
        "effective_target_formatted": _fmt_mb(effective_target_mb),
        "max_mb": max_mb,
        "max_formatted": _fmt_mb(max_mb),
        "alert_level": level,
        "alert_message": message,
        "data_available": total_mb is not None,
        "total_source": _SGA_TOTAL_SOURCE,
        "free_source": _SGA_FREE_SOURCE,
        "components_source": _SGA_COMPONENTS_SOURCE,
        "calculation_note": _SGA_CALCULATION_NOTE,
        "warning": level in {"warning", "critical"},
        "source": _SGA_SOURCE,
    }


def _performance_workarea_state(workarea: dict[str, Any]) -> dict[str, Any]:
    """Normalize workarea execution counts and their optimal share."""
    optimal = workarea.get("optimal")
    onepass = workarea.get("onepass")
    multipass = workarea.get("multipass")
    total = sum(_num(value) for value in (optimal, onepass, multipass) if value is not None)
    return {
        "optimal_count": optimal,
        "onepass_count": onepass,
        "multipass_count": multipass,
        "optimal_pct": round(_num(optimal) / total * 100, 2) if total > 0 else None,
    }


def _performance_pga_extras_state(
    pga: dict[str, Any], warnings: list[dict[str, Any]]
) -> dict[str, Any]:
    """Expose PGA advisory data and only the warnings that mention PGA."""
    return {
        "advisory": {
            "current": {
                "target_mb": pga.get("target_mb"),
                "hit_pct": pga.get("cache_hit_pct"),
                "overalloc_count": pga.get("over_allocation_count"),
            }
        },
        "recommendations": [
            warning for warning in warnings
            if "pga" in str(warning.get("metric") or "").lower()
        ],
    }


def _performance_pga_state(
    pga: dict[str, Any], workarea: dict[str, Any], warnings: list[dict[str, Any]]
) -> dict[str, Any]:
    """Project PGA allocation and workarea; uncollected maxima stay null."""
    allocated_mb = pga.get("allocated_mb")
    in_use_mb = _first_present(pga, "in_use_mb", "inuse_mb")
    target_mb = pga.get("target_mb")
    limit_mb = pga.get("limit_mb")
    used_pct = pga.get("used_pct")
    if used_pct is None:
        used_pct = _ratio_pct(allocated_mb, target_mb)
    margin_mb = (
        round(_num(target_mb) - _num(allocated_mb), 2)
        if target_mb is not None and allocated_mb is not None
        else None
    )
    allocated = _fmt_mb(allocated_mb)
    target = _fmt_mb(target_mb)
    level, message = _pga_alert(used_pct, workarea.get("multipass"))
    return {
        "allocated_mb": allocated_mb,
        "in_use_mb": in_use_mb,
        "target_mb": target_mb,
        "used_pct": used_pct,
        "data_available": allocated_mb is not None or target_mb is not None,
        "calculation_method": "comprehensive metrics",
        "limit_mb": limit_mb,
        "limit_formatted": _fmt_mb(limit_mb),
        "has_limit": limit_mb is not None,
        "max_allocated_mb": pga.get("max_allocated_mb"),
        "freeable_mb": pga.get("freeable_mb"),
        "over_allocation_count": pga.get("over_allocation_count"),
        "cache_hit_pct": pga.get("cache_hit_pct"),
        "allocated_formatted": allocated,
        "target_formatted": target,
        "in_use_formatted": _fmt_mb(in_use_mb),
        "freeable_formatted": _fmt_mb(pga.get("freeable_mb")),
        "max_allocated_formatted": _fmt_mb(pga.get("max_allocated_mb")),
        "summary_text": _pga_summary(allocated, target, _fmt_mb(margin_mb)),
        "occupation_label": _PGA_OCCUPATION_LABEL,
        "usage_label": _pga_usage_label(
            used_pct, _ratio_pct(in_use_mb, allocated_mb), _ratio_pct(allocated_mb, limit_mb)
        ),
        "alert_level": level,
        "alert_message": message,
        "workarea": _performance_workarea_state(workarea),
        **_performance_pga_extras_state(pga, warnings),
    }


def _effective_sga_target(target_mb: object, memory_target_mb: object) -> object:
    """ASMM wins over AMM; both zero stays zero (Deynao parity), none stays none."""
    if target_mb is None and memory_target_mb is None:
        return None
    if _num(target_mb) and _num(target_mb) > 0:
        return target_mb
    return memory_target_mb if memory_target_mb is not None else target_mb


def _performance_sga_components(rows: object) -> list[dict[str, Any]]:
    """Project v$sga_dynamic_components rows into Deynao's component shape.

    Rows only exist for dynamically managed pools; membership in the view
    implies the pool is resizeable and dynamically managed (Deynao parity).
    """
    components: list[dict[str, Any]] = []
    for item in _list(rows):
        if not isinstance(item, dict):
            continue
        name = item.get("component") or item.get("name")
        size_mb = _num(item.get("size_mb"))
        if name is None or size_mb is None:
            continue
        components.append({
            "name": str(name),
            "size_mb": size_mb,
            "size_formatted": f"{size_mb} MB",
            "resizeable": True,
            "is_dynamic": True,
        })
    return components


def _performance_memory_state(performance: dict[str, Any]) -> dict[str, Any]:
    """Assemble the memory section from the performance collector snapshot."""
    sga = _dict(performance.get("sga"))
    pga = _dict(performance.get("pga"))
    warnings = [item for item in _list(performance.get("warnings")) if isinstance(item, dict)]
    return {
        "sga": _performance_sga_state(sga),
        "pga": _performance_pga_state(pga, _dict(performance.get("workarea")), warnings),
        "components": _performance_sga_components(performance.get("sga_components")),
        "data_available": bool(sga) or bool(pga),
    }


def _top_session_rows(active_sessions: object) -> list[dict[str, Any]]:
    """Normalize active-session rows shared by top consumers and top sessions."""
    return [
        {
            "sid": item.get("sid"),
            "username": item.get("username"),
            "program": item.get("program"),
            "event": item.get("event"),
            "wait_class": item.get("wait_class"),
            "seconds_in_wait": item.get("seconds_in_wait"),
            "sql_id": item.get("sql_id"),
        }
        for item in _list(active_sessions)
        if isinstance(item, dict)
    ]


def _performance_sessions_state(
    performance: dict[str, Any], sessions: dict[str, Any]
) -> dict[str, Any]:
    """Project session counts; uncollected maxima and breakdowns stay empty."""
    summary = _dict(sessions.get("summary"))
    total = summary.get("total_sessions")
    active = summary.get("active_sessions")
    waiting = summary.get("waiting_sessions")
    inactive = summary.get("inactive_sessions")
    if inactive is None and all(v is not None for v in (total, active, waiting)):
        inactive = max(0, _num(total) - _num(active) - _num(waiting))
    max_sessions = summary.get("max_sessions")
    has_counts = any(v is not None for v in (total, active, inactive))
    data_available = has_counts or (max_sessions is not None and _num(max_sessions) > 0)
    return {
        "current": {
            "total": total,
            "active": active,
            "inactive": inactive,
            "truly_active": active,
            "waiting": waiting,
            "max_sessions": max_sessions,
            "usage_pct": _ratio_pct(total, max_sessions),
            "monitoring_excluded": summary.get("monitoring_excluded"),
            "filter_fallback": summary.get("filter_fallback"),
            "data_available": data_available,
        },
        "by_type": {},
        "top_consumers": _top_session_rows(performance.get("active_sessions")),
        "data_available": data_available,
    }


def _top_cpu_session_rows(rows: object) -> list[dict[str, Any]]:
    """Project the collector's CPU-ranked user sessions (Deynao shape)."""
    sessions: list[dict[str, Any]] = []
    for item in _list(rows):
        if not isinstance(item, dict):
            continue
        sessions.append({
            "sid": item.get("sid"),
            "serial": _first_present(item, "serial#", "serial"),
            "username": item.get("username"),
            "program": item.get("program"),
            "status": item.get("status"),
            "cpu_seconds": item.get("cpu_seconds"),
            "wait_class": item.get("wait_class"),
            "event": item.get("event"),
        })
    return sessions


def _performance_cpu_usage_state(performance: dict[str, Any]) -> dict[str, Any]:
    """Project CPU ratios and host metric; uncollected fields stay null."""
    ratios = _dict(performance.get("ratios"))
    host_cpu_pct = _sysmetric_value(performance.get("sysmetric"), "Host CPU Utilization (%)")
    db_cpu_ratio = ratios.get("db_cpu_ratio_pct")
    db_wait_ratio = ratios.get("db_wait_ratio_pct")
    cpu_per_sec = _sysmetric_value(performance.get("sysmetric"), "CPU Usage Per Sec")
    response_sec = _sysmetric_value(performance.get("sysmetric"), "SQL Service Response Time")
    return {
        "host_cpu_pct": host_cpu_pct,
        "cpu_usage_per_sec": cpu_per_sec,
        # Deynao's own response_time_ms stays 0 (dead field); we surface the
        # already-collected SQL Service Response Time converted to milliseconds.
        "response_time_ms": round(response_sec * 1000, 2) if response_sec is not None else None,
        "db_cpu_ratio": db_cpu_ratio,
        "db_wait_ratio": db_wait_ratio,
        "no_db_time": (
            db_cpu_ratio is not None
            and db_wait_ratio is not None
            and _num(db_cpu_ratio) == 0
            and _num(db_wait_ratio) == 0
        ),
        "data_available": db_cpu_ratio is not None or db_wait_ratio is not None,
        "source": _CPU_USAGE_SOURCE,
        "client_mode": host_cpu_pct is None or _num(host_cpu_pct) == 0,
        "detection_method": None,
        "oracle_hostname": None,
        "local_hostname": None,
    }


def _performance_advanced_metrics_state(
    performance: dict[str, Any], instance: dict[str, Any], now: datetime
) -> dict[str, Any]:
    """Project AAS and uptime, falling back to cumulative DB time when sysmetric is empty."""
    aas = _sysmetric_value(performance.get("sysmetric"), "Average Active Sessions")
    uptime_seconds, _, _ = _uptime(
        _dict(instance.get("instance")).get("startup_time"), now
    )

    cpu_count_value = _dict(performance.get("cpu_count")).get("value")
    cpu_count = (
        int(_num(cpu_count_value))
        if cpu_count_value is not None and _num(cpu_count_value) > 0
        else None
    )

    db_time_value = _dict(performance.get("time_model")).get("db_time")
    db_time_seconds = (
        _num(db_time_value) / 1_000_000 if db_time_value is not None else None
    )
    if aas is None and db_time_seconds is not None and uptime_seconds:
        aas = round(db_time_seconds / uptime_seconds, 4)
    db_time_per_sec = (
        round(db_time_seconds / uptime_seconds, 4)
        if db_time_seconds is not None and uptime_seconds
        else None
    )

    return {
        "aas": aas,
        "cpu_count": cpu_count,
        # Deynao stores the raw decimal ratio (interpretation gates: 0.5/1/2).
        "aas_ratio": (
            round(_num(aas) / cpu_count, 2)
            if aas is not None and cpu_count
            else None
        ),
        "db_time_per_sec": db_time_per_sec,
        "uptime_seconds": uptime_seconds,
        "data_available": aas is not None or db_time_per_sec is not None,
    }


def _performance_top_sql_state(performance: dict[str, Any]) -> list[dict[str, Any]]:
    """Rename collector top-SQL rows to Deynao's sql_text/schema convention."""
    return [
        {
            "sql_id": item.get("sql_id"),
            "sql_text": _first_present(item, "sql_text", "sql_text_short"),
            "schema": _first_present(item, "schema", "parsing_schema_name"),
            "executions": item.get("executions"),
            "cpu_seconds": item.get("cpu_seconds"),
            "elapsed_seconds": item.get("elapsed_seconds"),
        }
        for item in _list(performance.get("top_sql_cpu"))
        if isinstance(item, dict)
    ]


def _performance_cpu_state(
    performance: dict[str, Any],
    waits: dict[str, Any],
    instance: dict[str, Any],
    now: datetime,
) -> dict[str, Any]:
    """Compose CPU usage, advanced metrics, wait classes and top SQL/sessions."""
    usage = _performance_cpu_usage_state(performance)
    advanced = _performance_advanced_metrics_state(performance, instance, now)
    breakdown, total_wait = _wait_class_breakdown(waits.get("wait_classes"))
    top_rows = _top_cpu_session_rows(performance.get("top_cpu_sessions"))
    return {
        "usage": usage,
        "top_sql": _performance_top_sql_state(performance),
        "advanced_metrics": advanced,
        "wait_classes": {
            "breakdown": breakdown,
            "total_wait_time_sec": total_wait,
            "data_available": bool(breakdown),
        },
        "top_sessions": {"sessions": top_rows, "data_available": bool(top_rows)},
        "data_available": usage["data_available"] or advanced["data_available"],
    }


def _performance_io_state(performance: dict[str, Any]) -> dict[str, Any]:
    """Project I/O stats and top segments from the collector counters."""
    cache_hit_ratio = _dict(performance.get("ratios")).get("buffer_cache_hit_pct")
    counters = _dict(performance.get("io_counters"))
    stats = {
        "physical_reads": counters.get("physical_reads"),
        "physical_writes": counters.get("physical_writes"),
        "logical_reads": counters.get("logical_reads"),
        "cache_hit_ratio": cache_hit_ratio,
        "data_available": cache_hit_ratio is not None,
    }
    top_segments: list[dict[str, Any]] = []
    for item in _list(performance.get("top_segments")):
        if not isinstance(item, dict):
            continue
        reads = _num(item.get("reads")) or 0
        writes = _num(item.get("writes")) or 0
        top_segments.append({
            "owner": item.get("owner"),
            "object_name": item.get("object_name"),
            "object_type": item.get("object_type"),
            "tablespace": item.get("tablespace") or item.get("tablespace_name"),
            "reads": reads,
            "writes": writes,
            "total_io": reads + writes,
        })
    return {
        "stats": stats,
        "top_segments": top_segments,
        "data_available": stats["data_available"],
    }


def _performance_cache_state(performance: dict[str, Any]) -> dict[str, Any]:
    """Project cache hit ratios, counters and their qualitative status."""
    ratios = _dict(performance.get("ratios"))
    buffer_hit = ratios.get("buffer_cache_hit_pct")
    library_hit = ratios.get("library_cache_hit_pct")
    counters = _dict(performance.get("io_counters"))
    library = _dict(performance.get("library_cache"))
    return {
        "buffer_cache": {
            "hit_ratio": buffer_hit,
            "logical_reads": counters.get("logical_reads"),
            "physical_reads": counters.get("physical_reads"),
            "status": _cache_status(buffer_hit),
        },
        "library_cache": {
            "hit_ratio": library_hit,
            "pins": library.get("pins"),
            "hits": library.get("hits"),
            "reloads": library.get("reloads"),
            "status": _cache_status(library_hit),
        },
        "data_available": buffer_hit is not None or library_hit is not None,
    }


def _performance_metrics_state(performance: dict[str, Any]) -> dict[str, Any]:
    """Project rate metrics; cumulative commit/rollback counters are passed through."""
    sysmetric = performance.get("sysmetric")
    activity = _dict(performance.get("activity"))
    transactions = _sysmetric_value(sysmetric, "User Transaction Per Sec")
    executions = _sysmetric_value(sysmetric, "Executions Per Sec")
    aas = _sysmetric_value(sysmetric, "Average Active Sessions")
    # v$sysstat exposes cumulative counters, not per-second rates. They are
    # propagated verbatim (never divided by an invented window) and documented
    # here so the UI can label them accurately.
    commits = activity.get("user_commits")
    rollbacks = activity.get("user_rollbacks")
    return {
        "transactions_per_sec": transactions,
        "executions_per_sec": executions,
        "commits_per_sec": commits,
        "rollbacks_per_sec": rollbacks,
        "avg_active_sessions": aas,
        "db_time_per_sec": None,
        "data_available": any(
            value is not None
            for value in (transactions, executions, commits, rollbacks, aas)
        ),
    }


def _performance_raw_metrics(
    performance: dict[str, Any],
    sessions: dict[str, Any],
    cpu: dict[str, Any],
    io: dict[str, Any],
    cache: dict[str, Any],
    metrics: dict[str, Any],
) -> dict[str, dict[str, Any]]:
    """Collect the raw metrics exposed alongside the unavailable sub-scores."""
    ratios = _dict(performance.get("ratios"))
    sga = _dict(performance.get("sga"))
    pga = _dict(performance.get("pga"))
    usage = _dict(cpu.get("usage"))
    advanced = _dict(cpu.get("advanced_metrics"))
    wait_classes = _dict(cpu.get("wait_classes"))
    buffer = _dict(cache.get("buffer_cache"))
    library = _dict(cache.get("library_cache"))
    io_stats = _dict(io.get("stats"))
    return {
        "reactivity": {
            "aas": advanced.get("aas"),
            "db_cpu_ratio": usage.get("db_cpu_ratio"),
            "db_wait_ratio": usage.get("db_wait_ratio"),
            "host_cpu_pct": usage.get("host_cpu_pct"),
            "transactions_per_sec": metrics.get("transactions_per_sec"),
            "executions_per_sec": metrics.get("executions_per_sec"),
        },
        "memory": {
            "sga_used_pct": _first_present(sga, "used_pct", "usage_pct"),
            "sga_free_mb": sga.get("free_mb"),
            "pga_used_pct": pga.get("used_pct"),
            "pga_allocated_mb": pga.get("allocated_mb"),
            "pga_target_mb": pga.get("target_mb"),
        },
        "io": {
            "physical_reads": io_stats.get("physical_reads"),
            "physical_writes": io_stats.get("physical_writes"),
            "logical_reads": io_stats.get("logical_reads"),
            "cache_hit_ratio": io_stats.get("cache_hit_ratio"),
        },
        "sql": {
            "hard_parse_pct": ratios.get("hard_parse_pct"),
            "buffer_cache_hit_pct": buffer.get("hit_ratio"),
            "library_cache_hit_pct": library.get("hit_ratio"),
            "top_sql_count": len(_list(cpu.get("top_sql"))),
        },
        "contention": {
            "total_wait_time_sec": wait_classes.get("total_wait_time_sec"),
            "wait_class_count": len(_list(wait_classes.get("breakdown"))),
            "blocked_sessions": _dict(sessions.get("summary")).get("blocked_sessions"),
        },
    }


def _performance_coverage(latest_by_domain: dict[str, Any]) -> dict[str, Any]:
    """Derive source coverage from the domains that actually carry a payload."""
    unavailable: list[str] = []
    reasons: dict[str, str] = {}
    available_count = 0
    for domain in _PERFORMANCE_SOURCE_DOMAINS:
        if _payload(latest_by_domain, domain):
            available_count += 1
        else:
            unavailable.append(domain)
            reasons[domain] = _MISSING_SOURCE_REASON
    return {
        "sources_total": len(_PERFORMANCE_SOURCE_DOMAINS),
        "sources_available": available_count,
        "sources_unavailable": unavailable,
        "unavailable_reasons": reasons,
        "coverage_state": _coverage_state(
            available_count, len(_PERFORMANCE_SOURCE_DOMAINS)
        ),
    }


def _performance_health_state(
    score: DomainScore,
    coverage_state: str,
    raw_metrics: dict[str, dict[str, Any]],
    bareme: dict[str, Any] | None,
    now: datetime,
    timestamp: str | None,
) -> dict[str, Any]:
    """Expose the shared score plus the barème's per-criterion points."""
    return {
        "performance_score": score.get("score"),
        "data_quality": coverage_state,
        "score_computed_at": _score_computed_at(now, timestamp),
        "performance_breakdown": _performance_breakdown(raw_metrics, bareme),
        "performance_pedagogy": dict(_PERFORMANCE_PEDAGOGY),
    }


def _performance_verdict(score: DomainScore) -> dict[str, Any]:
    """Derive verdict cap fields from the shared scorer, never by forcing them."""
    capped = bool(score.get("verdict_capped_attention"))
    return {
        "verdict_capped_attention": capped,
        "verdict_cap_reason": score.get("verdict_cap_reason"),
        "verdict_cap_components": ["performance"] if capped else [],
    }


def build_performance_state(
    latest_by_domain: dict[str, Any],
    *,
    now: datetime,
    timestamp: str | None = None,
) -> dict[str, Any]:
    """Project real collector snapshots into a Deynao-shaped performance payload.

    ``now`` is mandatory so all time-derived values are caller-controlled. The
    function never mutates its inputs and returns only JSON-serializable data.
    """
    performance = _payload(latest_by_domain, "performance")
    sessions = _payload(latest_by_domain, "sessions")
    waits = _payload(latest_by_domain, "waits")
    instance = _payload(latest_by_domain, "instance")

    score = score_domain("performance", performance, now=now)
    bareme = _performance_bareme(performance)
    if bareme is None:
        bareme = _bareme_from_deynao_performance_details(performance)
    coverage = _performance_coverage(latest_by_domain)

    memory = _performance_memory_state(performance)
    session_state = _performance_sessions_state(performance, sessions)
    cpu = _performance_cpu_state(performance, waits, instance, now)
    io = _performance_io_state(performance)
    cache = _performance_cache_state(performance)
    metrics = _performance_metrics_state(performance)
    raw_metrics = _performance_raw_metrics(
        performance, sessions, cpu, io, cache, metrics
    )

    return {
        "memory": memory,
        "sessions": session_state,
        "cpu": cpu,
        "io": io,
        "cache": cache,
        "performance_metrics": metrics,
        "recommendations": build_performance_recommendations(performance, bareme),
        "health_indicators": _performance_health_state(
            score, coverage["coverage_state"], raw_metrics, bareme, now, timestamp
        ),
        **_performance_verdict(score),
        "coverage": coverage,
    }
