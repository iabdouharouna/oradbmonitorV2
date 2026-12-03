"""Pure-function parity tests for Deynao's "Vue d'ensemble" and Performance models.

Fixtures are embedded and deterministic, calibrated to the published Deynao
sample scores. The live 2026-11-24 FREEPDB1 payload actually reproduces the
same licensing (42) and security (65) scores, so no calibration divergence
remains for those two views. No /tmp file, network or database is touched at
test runtime.
"""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone

import pytest

from app.services.monitoring.parity import (
    VIEW_WEIGHTS,
    DomainScore,
    _attention_points,  # Direct test: no public scorer caps a view at >=80.
    _effective_sga_target,
    build_overview_state,
    build_performance_state,
    compute_global_health,
    score_domain,
)
from app.services.oracle.collectors.performance import _dedupe_sysmetric, _pick_windowed_metrics


def _available_score(
    score: int,
    *,
    capped: bool = False,
    cap_reason: str | None = None,
) -> DomainScore:
    """Build an available DomainScore with explicit verdict-cap fields."""
    return {
        "score": score,
        "available": True,
        "details": None,
        "verdict_capped_attention": capped,
        "verdict_cap_reason": cap_reason,
    }


def _unavailable_score() -> DomainScore:
    """Build an unavailable DomainScore with no fabricated score."""
    return {
        "score": None,
        "available": False,
        "details": None,
        "verdict_capped_attention": False,
        "verdict_cap_reason": None,
    }


def _scores_with(
    *entries: tuple[str, int, bool, str | None],
) -> dict[str, DomainScore]:
    """Build a score map where only the listed views are available."""
    scores = {view: _unavailable_score() for view in VIEW_WEIGHTS}
    for view, score, capped, cap_reason in entries:
        scores[view] = _available_score(score, capped=capped, cap_reason=cap_reason)
    return scores


def _sample_latest_by_domain() -> dict[str, object]:
    """Return a fresh minimal collector snapshot map mirroring the live payload."""

    def snapshot(payload: dict[str, object]) -> dict[str, object]:
        return {"status": "success", "payload": payload}

    return {
        "instance": snapshot({
            "instance": {
                "instance_name": "FREE",
                "status": "OPEN",
                "database_status": "ACTIVE",
                "log_mode": "ARCHIVELOG",
                "open_mode": "READ WRITE",
                "version": "23.0.0.0.0",
                "startup_time": "2026-11-24 08:05:00",
                "db_name": "FREE",
            }
        }),
        "sessions": snapshot({
            "summary": {
                "total_sessions": 92,
                "active_sessions": 92,
                "inactive_sessions": 0,
                "blocked_sessions": 0,
                "max_processes": 200,
                "pga_aggregate_target": 536870912,
                "pga_aggregate_limit": 2147483648,
            },
            # Deynao processes barème: 5/5 essentiels → 40, slots 97/200 → 30,
            # PGA ~50/512 MB → 30 → score 100 (as published by Deynao).
            "background_processes": [
                {"name": name, "pid": i + 1, "program": "oracle", "pga_used_mb": 10.0}
                for i, name in enumerate(["PMON", "SMON", "LGWR", "DBW0", "CKPT"])
            ],
        }),
        "capacity": snapshot({
            "tablespaces": [
                {"name": "SYSTEM", "used_pct": 97.38, "autoextensible": "YES",
                 "size_mb": 380.0, "used_mb": 370.06, "free_mb": 9.94},
                {"name": "SYSAUX", "used_pct": 83.13, "autoextensible": "YES",
                 "size_mb": 1010.0, "used_mb": 839.13, "free_mb": 170.87},
                {"name": "TEMP", "used_pct": 0.5, "autoextensible": "YES",
                 "size_mb": 17492.0, "used_mb": 1.0, "free_mb": 17491.0},
                {"name": "USERS", "used_pct": 1.2, "autoextensible": "YES",
                 "size_mb": 170.0, "used_mb": 6.06, "free_mb": 163.94},
                {"name": "UNDOTBS1", "used_pct": 2.1, "autoextensible": "YES",
                 "size_mb": 210.0, "used_mb": 36.44, "free_mb": 173.56},
            ]
        }),
        "logging": snapshot({
            # Deynao published journalisation score75: UNDO retention15min →35,
            # ARCHIVELOG sans destination FRA →20, REDO3 groupes non multiplexés →20.
            "database": {"log_mode": "ARCHIVELOG"},
            "redo": [{"members": 1} for _ in range(3)],
            "undo": {"retention_seconds": 900, "used_pct": 0.0, "autoextend": True},
            "warnings": [],
        }),
        "alerts": snapshot({
            # Barème Deynao:1 épisode critique →15, volume6→0, diversité2→0 =85.
            "window_hours": 24,
            "alerts": (
                [{"message_level": 1, "message_text": "ORA-00600"} for _ in range(2)]
                + [{"message_level": 16, "message_text": "bruit"} for _ in range(4)]
            ),
        }),
        "storage": snapshot({
            "datafiles": [{} for _ in range(2)],
            "redo_logs": [{"members": 1} for _ in range(3)],
            "controlfiles": [{} for _ in range(2)],
        }),
        "backup": snapshot({
            # Barème Deynao: RTO0 (aucune) + ARCH0 (NOARCH) + RPO20 (neutralisé)
            # + FRA cfg0 + AUTOBACKUP0 + espace13 (non configurée) =33 (<40: cap).
            "jobs": [], "last_success": None, "last_complete": None, "last_archive": None,
            "log_mode": "NOARCHIVELOG", "fra": {}, "has_dest": False, "autobackup_on": False,
        }),
        "recommendations": snapshot({
            "findings": [{"type": "INFORMATION"} for _ in range(50)]
        }),
        "performance": snapshot({
            "sga": {"usage_pct": 89.96},
            "ratios": {
                "buffer_cache_hit_pct": 98.12,
                "library_cache_hit_pct": 94.24,
                "hard_parse_pct": 7.78,
                "db_cpu_ratio_pct": 89.92,
            },
            "workarea": {"multipass": 0},
            "warnings": [],
        }),
        "licenses": snapshot({
            # Indice Deynao: options0→35 + packs NONE→25 + usage0→25 + couverture7→15 =100.
            "features": [{} for _ in range(38)],
            "options": [{} for _ in range(90)],
            "summary": {"management_pack_access": "NONE", "coverage_sources": 7},
        }),
        "objects": snapshot({
            # Deynao barème: tables0%→30 + index1 UNUSABLE→20 +1 invalid→20 + stats0%→15 =85.
            "invalid_objects": [{}],
            "tables_stats": {"total": 100, "no_stats": 0},
            "indexes_status": {"unusable": 1, "invalid": 0},
            "stats_obsolete": {"total": 100, "obsolete": 0},
        }),
        "locks": snapshot({
            # Deynao barème:0 blocage→40 +0 attente→30 +0 deadlock→30 =100.
            "summary": {"blocking_locks": 0},
            "blocked_sessions": [],
            "lock_waits": [],
            "deadlocks_total": 0,
            "uptime_s": 3600,
        }),
        "jobs": snapshot({"summary": {
            # Deynao barème:0 échec/0 BROKEN →55 + planifiés0 retard →45 =100.
            "total_jobs": 10, "enabled_jobs": 5, "running_jobs": 0,
            "broken_jobs": 0, "failed_jobs": 0,
            "scheduled_jobs": 5, "late_jobs": 0,
        }}),
        "waits": snapshot({
            # Deynao barème: I/O0.02ms →40 + sessions0 →30 + classes0% →30 =100.
            "wait_classes": [{"time_waited_s": 4.25}],
            "io_latency_ms": 0.02,
            "current_waits": [],
        }),
        "security": snapshot({
            "users": [
                {"account_status": "OPEN", "authentication_type": "PASSWORD"}
                for _ in range(10)
            ] + [
                {"account_status": "OPEN", "authentication_type": "NONE"}
                for _ in range(1)
            ] + [
                {"account_status": "LOCKED", "authentication_type": "NONE"}
                for _ in range(30)
            ],
            "summary": {"granted_sys_privs": 1027},
        }),
    }


def _attention_latest_by_domain() -> dict[str, object]:
    """Return a snapshot map with seven attention-qualifying views for cap tests."""

    def snapshot(payload: dict[str, object]) -> dict[str, object]:
        return {"status": "success", "payload": payload}

    latest = _sample_latest_by_domain()
    latest["locks"] = snapshot({
        # Deynao barème:0 blocage→40 +0 attente→30, deadlocks non mesurés
        # (snapshot sans v$sysstat) →70, bande surveillance60-80 du test.
        "summary": {"blocking_locks": 0},
        "blocked_sessions": [],
        "lock_waits": [],
    })  # score 70
    latest["jobs"] = snapshot({
        # Deynao barème:10/100 en échec (10%) →25 + actifs non planifiés →20 =45.
        "summary": {"total_jobs": 100, "enabled_jobs": 10, "failed_jobs": 10,
                    "broken_jobs": 0, "running_jobs": 0,
                    "scheduled_jobs": 0, "late_jobs": 0},
    })  # score 45
    latest["waits"] = snapshot({
        # Deynao barème: I/O0.02ms →40 + classes part20% (15-30%) →15 =55.
        "wait_classes": [
            {"wait_class": "Concurrency", "time_waited_s": 200.0},
            {"wait_class": "CPU", "time_waited_s": 800.0},
        ],
        "io_latency_ms": 0.02,
    })  # score 55
    latest["alerts"] = snapshot({
        "window_hours": 24,
        "alerts": [{"message_level": 1} for _ in range(6)],
    })  # score 65
    return latest


def test_view_weights_match_deynao_weights_and_sum_to_108():
    """VIEW_WEIGHTS mirrors Deynao exactly; licensing is informational only."""
    # Arrange
    expected = {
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

    # Act
    weights = VIEW_WEIGHTS

    # Assert
    assert weights == expected
    assert sum(weights.values()) == 108
    assert weights["licensing"] == 0


@pytest.mark.parametrize(
    ("score", "expected_status"),
    [
        (39, "critical"),
        (40, "warning"),
        (59, "warning"),
        (60, "good"),
        (79, "good"),
        (80, "excellent"),
    ],
)
def test_compute_global_health_uses_deynao_status_bands(score, expected_status):
    """Deynao bands are >=80 excellent, >=60 good, >=40 warning, <40 critical."""
    # Arrange: one available weighted view pins the global mean to the boundary.
    scores = _scores_with(("capacity", score, False, None))

    # Act
    result = compute_global_health(scores)

    # Assert
    assert result["global_score"] == score
    assert result["status"] == expected_status


@pytest.mark.parametrize(
    (
        "entries",
        "expected_score",
        "expected_status",
        "expected_bounded",
        "expected_has_reasons",
    ),
    [
        pytest.param(
            (("capacity", 36, False, None), ("performance", 90, False, None)),
            59, "warning", False, True,
            id="base-warning-with-critical-reason-is-not-bounded",
        ),
        pytest.param(
            (("capacity", 20, False, None), ("performance", 60, False, None)),
            37, "critical", False, True,
            id="base-critical-with-critical-reason-is-not-bounded",
        ),
        pytest.param(
            (("capacity", 36, False, None), ("performance", 100, False, None)),
            63, "warning", True, True,
            id="base-good-degraded-to-warning-is-bounded",
        ),
        pytest.param(
            (
                ("capacity", 85, True, "rpo_archivelog_critical"),
                ("performance", 100, False, None),
            ),
            91, "warning", True, True,
            id="base-excellent-degraded-to-warning-is-bounded",
        ),
        pytest.param(
            (("capacity", 100, False, None),),
            100, "excellent", False, False,
            id="base-excellent-without-reasons-is-not-bounded",
        ),
        pytest.param(
            (("capacity", 65, True, "cap_capacity"),),
            65, "warning", True, True,
            id="base-good-degraded-by-capped-reason-is-bounded",
        ),
    ],
)
def test_verdict_bounded_only_when_rendered_verdict_is_degraded(
    entries, expected_score, expected_status, expected_bounded, expected_has_reasons
):
    """A base warning/critical is never bounded; degradation from good/excellent is."""
    # Arrange
    scores = _scores_with(*entries)

    # Act
    result = compute_global_health(scores)

    # Assert
    assert result["global_score"] == expected_score
    assert result["status"] == expected_status
    assert result["verdict_bounded"] is expected_bounded
    assert bool(result["verdict_bound_reasons"]) is expected_has_reasons


def test_verdict_bound_reasons_are_one_per_domain_critical_first_worst_first():
    """Critical reasons precede capped ones; each kind is ordered worst score first."""
    # Arrange: capacity/backups carry cap reasons but are critical by score, so
    # their emitted cap_reason must be None; licensing has weight 0 and objects
    # is healthy and uncapped, so neither qualifies.
    scores = _scores_with(
        ("capacity", 30, True, "cap_capacity"),
        ("backups", 36, True, "rpo_archivelog_critical"),
        ("performance", 20, False, None),
        ("security", 70, True, "cap_security"),
        ("journalisation", 55, True, "cap_journalisation"),
        ("objects", 85, False, None),
        ("licensing", 10, True, "cap_licensing"),
    )

    # Act
    result = compute_global_health(scores)

    # Assert
    assert result["verdict_bound_reasons"] == [
        {"view": "performance", "kind": "critical", "score": 20, "cap_reason": None},
        {"view": "capacity", "kind": "critical", "score": 30, "cap_reason": None},
        {"view": "backups", "kind": "critical", "score": 36, "cap_reason": None},
        {
            "view": "journalisation", "kind": "capped", "score": 55,
            "cap_reason": "cap_journalisation",
        },
        {"view": "security", "kind": "capped", "score": 70, "cap_reason": "cap_security"},
    ]


def test_compute_global_health_caps_verdict_when_backup_score_is_critical():
    """A critical capped backups view degrades a good mean to a bounded warning."""
    # Arrange: Deynao's published per-view scores; backups is capped critical.
    view_scores = {
        "capacity": 100,
        "backups": 36,
        "performance": 91,
        "security": 65,
        "journalisation": 75,
        "objects": 85,
        "locks": 100,
        "jobs": 100,
        "waits": 100,
        "files": 85,
        "processes": 100,
        "alerts": 85,
        "licensing": 100,  # indice Deynao:35+25+25+15
    }
    scores = {
        view: _available_score(
            score,
            capped=(view == "backups"),
            cap_reason="rpo_archivelog_critical" if view == "backups" else None,
        )
        for view, score in view_scores.items()
    }

    # Act
    result = compute_global_health(scores, timestamp="2026-11-24T08:27:40+00:00")

    # Assert
    assert result["global_score"] == 78
    assert result["status"] == "warning"
    # The mean is in the good band (60-79), so the critical reason degrades the
    # rendered verdict to warning and Deynao marks it as bounded.
    assert result["verdict_bounded"] is True
    reasons = result["verdict_bound_reasons"]
    assert len(reasons) == 1
    assert reasons[0]["view"] == "backups"
    # Top-level reason mirrors Deynao §4.2 (kind=critical, cap_reason=null);
    # the per-view breakdown carries the rpo_archivelog_critical cap reason.
    assert reasons[0]["kind"] == "critical"
    assert reasons[0]["cap_reason"] is None
    backups = next(item for item in result["breakdown"] if item["view"] == "backups")
    assert backups["verdict_capped_attention"] is True
    assert backups["verdict_cap_reason"] == "rpo_archivelog_critical"


def test_compute_global_health_excludes_unavailable_and_zero_weight_domains():
    """Only available, non-zero-weight views enter the weighted denominator."""
    # Arrange
    scores = {view: _unavailable_score() for view in VIEW_WEIGHTS}
    scores["capacity"] = _available_score(100)
    scores["licensing"] = _available_score(42)

    # Act
    result = compute_global_health(scores)

    # Assert
    assert result["global_score"] == 100
    assert result["available_weight"] == 20
    assert result["valid_views_count"] == 1
    breakdown = {item["view"]: item for item in result["breakdown"]}
    assert breakdown["licensing"]["available"] is True
    assert breakdown["licensing"]["score"] == 42
    assert breakdown["licensing"]["weight"] == 0
    for view in VIEW_WEIGHTS:
        if view not in {"capacity", "licensing"}:
            assert breakdown[view]["score"] is None
            assert breakdown[view]["available"] is False


def test_build_overview_state_maps_real_collector_payloads_to_deynao_shape():
    """Embedded live-shaped payloads reproduce the Deynao overview read model."""
    # Arrange
    latest_by_domain = _sample_latest_by_domain()
    before = deepcopy(latest_by_domain)
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_overview_state(
        latest_by_domain,
        target={"environment": "test"},
        now=now,
        timestamp="2026-11-24T08:31:00+00:00",
    )

    # Assert
    health = state["global_health"]
    assert health["global_score"] == 76
    assert health["status"] == "warning"
    assert health["verdict_bounded"] is True
    assert health["verdict_bound_reasons"][0]["view"] == "backups"

    scores = {item["view"]: item["score"] for item in health["breakdown"]}
    assert scores == {
        "capacity": 99,  # Deynao formula: 100 − Σ(size × base × type) = 98.81 → 99
        "backups": 33,  # barème Deynao: RTO0+ARCH0+RPO20+cfg0+auto0+espace13=33
        "performance": 76,
        "security": 65,
        "journalisation": 75,
        "objects": 85,
        "locks": 100,
        "jobs": 100,
        "waits": 100,
        "files": 85,
        "processes": 100,
        "alerts": 85,
        "licensing": 100,  # indice Deynao:35+25+25+15 (weight0)
    }

    instance = state["instance"]
    assert instance["instance_name"] == "FREE"
    assert instance["status"] == "OPEN"
    assert instance["uptime_str"] == "26m"
    assert instance["environment"] == "test"

    assert state["sessions"]["ACTIVE"] == 92
    assert state["sessions"]["total"] == 92
    assert state["sessions"]["blocked"] == 0

    assert len(state["tablespaces"]) == 5
    assert state["tablespaces"][0]["tablespace_name"] == "SYSTEM"
    assert state["tablespaces"][0]["used_pct"] == 97.38
    assert state["tablespaces"][0]["autoextend"] is True

    assert state["alerts"]["total"] == 6
    assert state["alerts"]["critical"] == 2  # fixture:2 épisodes ORA-00600 (level1)
    assert state["alerts"]["warning"] == 0
    assert state["alerts"]["info"] == 4  # fixture:4 alertes de bruit (level16)

    assert len(state["domain_cards"]) == 14
    assert state["executive"]["posture"] == "Attention"
    assert state["executive"]["action_plan"] == {
        "immediate": 1,
        "priority": 0,
        "surveillance": 3,
        "optimization": 8,
        "total": 12,
    }

    assert latest_by_domain == before


def test_executive_attention_points_are_capped_at_three_worst_first():
    """Only the three worst available views below 80 are surfaced, worst first."""
    # Arrange: seven views qualify, so the top-three cap is actually exercised.
    latest_by_domain = _attention_latest_by_domain()
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_overview_state(latest_by_domain, now=now)

    # Assert
    points = state["executive"]["attention_points"]
    assert [(point["view"], point["score"]) for point in points] == [
        ("backups", 33),
        ("jobs", 45),
        ("waits", 55),
    ]
    assert len(state["executive"]["recommended_actions"]) == 3


def test_attention_points_include_capped_view_above_threshold():
    """A capped view qualifies even at >=80; weight-0 and healthy views do not."""
    # Arrange: no public scorer caps a view at >=80, so exercise the projection
    # directly with synthetic domain state.
    domains = {
        "capacity": {"score": 95, "available": True, "details": None},
        "backups": {"score": 85, "available": True, "details": None},
        "performance": {"score": 90, "available": True, "details": None},
        "security": {"score": 79, "available": True, "details": None},
        "objects": {"score": 60, "available": True, "details": None},
        "licensing": {"score": 10, "available": True, "details": None},
    }
    scores = {
        "backups": _available_score(
            85, capped=True, cap_reason="rpo_archivelog_critical"
        ),
    }

    # Act
    points = _attention_points(domains, scores)

    # Assert
    assert [(point["view"], point["score"]) for point in points] == [
        ("objects", 60),
        ("security", 79),
        ("backups", 85),
    ]


def test_action_plan_uses_deynao_40_60_80_bands():
    """Severity buckets break at 40/60/80, not at the stale 70/85 thresholds."""
    # Arrange: locks=70 and objects=85 distinguish the corrected bands from the
    # stale ones; security/alerts=65 and jobs=50/waits=55 fill the other buckets.
    latest_by_domain = _attention_latest_by_domain()
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_overview_state(latest_by_domain, now=now)

    # Assert
    assert state["executive"]["action_plan"] == {
        "immediate": 1,
        "priority": 2,
        # alerts85→100 (barème Deynao, weight0) migre un item surveillance→optimization.
        "surveillance": 4,
        "optimization": 5,
        "total": 12,
    }


def test_score_domain_accepts_collector_aliases_and_rejects_missing_payload():
    """Collector domain names dispatch to their Deynao view scorers safely."""
    # Arrange
    cases = [
        ("backup", {
            "jobs": [], "last_success": None, "last_complete": None, "last_archive": None,
            "log_mode": "NOARCHIVELOG", "fra": {}, "has_dest": False, "autobackup_on": False,
        }, 33),
        ("logging", {
            "database": {"log_mode": "ARCHIVELOG"},
            "redo": [{"members": 2, "size_mb": 200.0} for _ in range(3)],
            "fra": {"name": "FRA", "limit_gb": 100.0, "used_pct": 10.0},
            "switches_24h": 2,
            "undo": {"retention_seconds": 1800, "used_pct": 10.0, "autoextend": True},
        }, 100),
        ("storage", {"redo_logs": [{"members": 2}], "controlfiles": [{}]}, 100),
        ("sessions", {
            "summary": {
                "blocked_sessions": 0,
                "total_sessions": 0,
                "max_processes": 200,
                "pga_aggregate_target": 536870912,
                "pga_aggregate_limit": 2147483648,
            },
            "background_processes": [
                {"name": name, "pid": i + 1, "program": "oracle", "pga_used_mb": 1.5}
                for i, name in enumerate(["PMON", "SMON", "LGWR", "DBW0", "CKPT"])
            ],
        }, 100),
        ("licenses", {"features": [], "options": []}, 85),  #35+25+25+0 (couverture absente→0)
            ("licenses", {"features": [], "options": [], "summary": {"management_pack_access": "NONE", "coverage_sources": 7}}, 100),
    ]

    # Act
    scores = [score_domain(view, payload)["score"] for view, payload, _ in cases]
    missing = score_domain("capacity", None)

    # Assert
    assert scores == [expected for _, _, expected in cases]
    assert missing["available"] is False
    assert missing["score"] is None


def test_score_domain_forwards_now_to_backup_scoring():
    """The caller's clock reaches backup scoring through both view aliases."""
    # Arrange: last_complete/last_archive13h/6h before ``now`` are fresh under
    # the supplied clock (RTO30 + RPO20) but stale under the real 2026 clock
    # (RTO4), so the asserted100 proves ``now`` is actually forwarded.
    payload = {
        "jobs": [],
        "last_success": "2020-01-01T23:00:00Z",
        "last_complete": "2020-01-01T23:00:00Z",
        "last_archive": "2020-01-02T06:00:00Z",
        "log_mode": "ARCHIVELOG",
        "fra": {"name": "FRA", "limit_mb": 100.0, "used_pct": 10.0},
        "has_dest": True,
        "autobackup_on": True,
    }
    now = datetime(2020, 1, 2, 12, tzinfo=timezone.utc)

    # Act
    result = score_domain("backup", payload, now=now)
    alias = score_domain("backups", payload, now=now)

    # Assert
    assert result["score"] == 100
    assert result["available"] is True
    assert alias["score"] == 100
    assert alias["available"] is True


def _performance_latest_by_domain() -> dict[str, object]:
    """Return a fresh five-domain snapshot calibrated to the Deynao Performance sample."""

    def snapshot(payload: dict[str, object]) -> dict[str, object]:
        return {"status": "success", "payload": payload}

    return {
        "performance": snapshot({
            "sga": {
                "total_mb": 1529.12,
                "used_mb": 1455.31,
                "free_mb": 73.81,
                "used_pct": 95.17,
                "target_mb": 0,
                "max_mb": 1536.0,
                "memory_target_mb": 0,
            },
            "sga_components": [
                {"component": "DEFAULT buffer cache", "size_mb": 704.0},
                {"component": "shared pool", "size_mb": 448.0},
                {"component": "large pool", "size_mb": 288.0},
                {"component": "Shared IO Pool", "size_mb": 64.0},
            ],
            "pga": {
                "allocated_mb": 10.0146484375,
                "in_use_mb": 8.482421875,
                "target_mb": 512.0,
                "used_pct": 2.0,
                "limit_mb": 2048.0,
                "max_allocated_mb": 120.1162109375,
                "freeable_mb": 0.75,
                "over_allocation_count": 0,
                "cache_hit_pct": 100.0,
            },
            "ratios": {
                "buffer_cache_hit_pct": 95.79,
                "library_cache_hit_pct": 93.76,
                "hard_parse_pct": 7.9,
                "db_cpu_ratio_pct": 1.89,
                "db_wait_ratio_pct": 98.11,
            },
            "workarea": {"optimal": 20175, "onepass": 0, "multipass": 0},
            "io_counters": {
                "logical_reads": 7269905,
                "physical_reads": 523103,
                "physical_writes": 8800,
            },
            "library_cache": {"pins": 1834838, "hits": 1686043, "reloads": 31157},
            "top_segments": [{
                "owner": "AUDSYS",
                "object_name": "AUD$UNIFIED",
                "object_type": "TABLE PARTITION",
                "tablespace_name": "SYSAUX",
                "reads": 2200,
                "writes": 11900,
            }],
            "sysmetric": [
                {"metric_name": "Host CPU Utilization (%)", "value": 0},
                {"metric_name": "Average Active Sessions", "value": 0},
                {"metric_name": "User Transaction Per Sec", "value": 0},
                {"metric_name": "Executions Per Sec", "value": 0},
            ],
            "top_sql_cpu": [{
                "sql_id": "abc123",
                "sql_text_short": "SELECT * FROM dual",
                "parsing_schema_name": "SYS",
                "executions": 10,
                "cpu_seconds": 1.5,
                "elapsed_seconds": 2.0,
            }],
            "active_sessions": [{
                "sid": 1,
                "username": "DBSNMP",
                "program": "sqlplus",
                "event": "SQL*Net message from client",
                "wait_class": "Network",
                "seconds_in_wait": 5,
                "sql_id": "abc123",
            }],
            "top_cpu_sessions": [{
                "sid": 7,
                "serial#": 42,
                "username": "DBSNMP",
                "program": "sqlplus",
                "status": "ACTIVE",
                "cpu_seconds": 12.5,
                "wait_class": "CPU",
                "event": "ON CPU",
            }],
            "activity": {"user_commits": 100, "user_rollbacks": 2},
            "warnings": [],
        }),
        "sessions": snapshot({
            "summary": {
                "total_sessions": 0,
                "active_sessions": 0,
                "waiting_sessions": 0,
                "inactive_sessions": 0,
                "max_sessions": 322,
                "monitoring_excluded": 2,
                "filter_fallback": False,
                "blocked_sessions": 0,
            }
        }),
        "waits": snapshot({
            "wait_classes": [
                {"wait_class": "CPU", "time_waited_s": 2.0, "total_waits": 100},
                {"wait_class": "Network", "time_waited_s": 3.65, "total_waits": 50},
            ]
        }),
        "instance": snapshot({
            "instance": {
                "instance_name": "FREE",
                "startup_time": "2026-11-24 08:05:00",
                "status": "OPEN",
            }
        }),
        "recommendations": snapshot({
            "findings": [{
                "type": "SQL",
                "severity": "medium",
                "title": "Hard parse élevé",
                "message": "Le taux de hard parse dépasse 5%.",
                "recommendation": "Utiliser des bind variables.",
            }],
            "recommendations": [],
        }),
    }


def test_build_performance_state_maps_sga_and_pga_from_collector_payload():
    """SGA/PGA sizes, formatting, alerts and workarea come from the real snapshot."""
    # Arrange
    latest_by_domain = _performance_latest_by_domain()
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_performance_state(latest_by_domain, now=now)

    # Assert
    memory = state["memory"]
    assert memory["data_available"] is True
    assert memory["components"] == [
        {
            "name": "DEFAULT buffer cache",
            "size_mb": 704.0,
            "size_formatted": "704.0 MB",
            "resizeable": True,
            "is_dynamic": True,
        },
        {
            "name": "shared pool",
            "size_mb": 448.0,
            "size_formatted": "448.0 MB",
            "resizeable": True,
            "is_dynamic": True,
        },
        {
            "name": "large pool",
            "size_mb": 288.0,
            "size_formatted": "288.0 MB",
            "resizeable": True,
            "is_dynamic": True,
        },
        {
            "name": "Shared IO Pool",
            "size_mb": 64.0,
            "size_formatted": "64.0 MB",
            "resizeable": True,
            "is_dynamic": True,
        },
    ]

    sga = memory["sga"]
    assert sga["current_mb"] == 1529.12
    assert sga["used_mb"] == 1455.31
    assert sga["free_mb"] == 73.81
    assert sga["used_pct"] == 95.17
    assert sga["free_pct"] == 4.83
    assert sga["total_formatted"]["formatted"] == "1.5 GB"
    assert sga["used_formatted"]["formatted"] == "1.4 GB"
    assert sga["free_formatted"]["formatted"] == "73.8 MB"
    assert sga["summary_text"] == "1.4 GB / 1.5 GB (Libre: 73.8 MB)"
    assert sga["usage_label"] == "Occupation: 95.17% • Libre: 4.83%"
    assert sga["max_formatted"]["formatted"] == "1.5 GB"
    # Deynao parity: target/memory_target/effective/max are distinct fields.
    assert sga["target_mb"] == 0
    assert sga["target_formatted"]["formatted"] == "0.0 MB"
    assert sga["memory_target_mb"] == 0
    assert sga["effective_target_mb"] == 0
    assert sga["effective_target_formatted"]["formatted"] == "0.0 MB"
    assert sga["max_mb"] == 1536.0
    assert sga["alert_level"] == "critical"
    assert sga["warning"] is True
    assert sga["data_available"] is True

    pga = memory["pga"]
    assert pga["allocated_mb"] == 10.0146484375
    assert pga["in_use_mb"] == 8.482421875
    assert pga["target_mb"] == 512.0
    assert pga["used_pct"] == 2.0
    assert pga["limit_mb"] == 2048.0
    assert pga["has_limit"] is True
    assert pga["allocated_formatted"]["formatted"] == "10.0 MB"
    assert pga["target_formatted"]["formatted"] == "512 MB"
    assert pga["alert_level"] == "normal"
    assert pga["data_available"] is True
    assert pga["workarea"]["optimal_count"] == 20175
    assert pga["workarea"]["optimal_pct"] == 100.0
    assert pga["advisory"]["current"]["target_mb"] == 512.0


def test_build_performance_state_maps_sessions_cpu_io_cache_and_metrics():
    """Session, CPU, I/O, cache and rate metrics are renamed without invented values."""
    # Arrange
    latest_by_domain = _performance_latest_by_domain()
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_performance_state(latest_by_domain, now=now)

    # Assert
    sessions = state["sessions"]
    assert sessions["data_available"] is True
    assert sessions["current"]["total"] == 0
    assert sessions["current"]["active"] == 0
    assert sessions["current"]["max_sessions"] == 322
    assert sessions["current"]["usage_pct"] == 0.0
    assert sessions["current"]["monitoring_excluded"] == 2
    assert sessions["current"]["filter_fallback"] is False
    assert sessions["by_type"] == {}
    assert sessions["top_consumers"][0]["username"] == "DBSNMP"

    cpu = state["cpu"]
    assert cpu["data_available"] is True
    assert cpu["usage"]["db_cpu_ratio"] == 1.89
    assert cpu["usage"]["db_wait_ratio"] == 98.11
    assert cpu["usage"]["host_cpu_pct"] == 0.0
    assert cpu["usage"]["client_mode"] is True
    assert cpu["usage"]["no_db_time"] is False
    assert cpu["usage"]["source"] == "v$sys_time_model"
    assert cpu["advanced_metrics"]["aas"] == 0.0
    assert cpu["advanced_metrics"]["cpu_count"] is None
    assert cpu["advanced_metrics"]["aas_ratio"] is None
    assert cpu["advanced_metrics"]["uptime_seconds"] == 1560
    assert cpu["top_sql"][0]["sql_text"] == "SELECT * FROM dual"
    assert cpu["top_sql"][0]["schema"] == "SYS"
    assert cpu["wait_classes"]["total_wait_time_sec"] == 5.65
    assert cpu["wait_classes"]["breakdown"] == [
        {"class": "CPU", "time_seconds": 2.0, "waits": 100, "pct": 35.4},
        {"class": "Network", "time_seconds": 3.65, "waits": 50, "pct": 64.6},
    ]
    assert cpu["wait_classes"]["data_available"] is True
    assert cpu["top_sessions"]["data_available"] is True
    top_session = cpu["top_sessions"]["sessions"][0]
    assert top_session["sid"] == 7
    assert top_session["serial"] == 42
    assert top_session["username"] == "DBSNMP"
    assert top_session["status"] == "ACTIVE"
    assert top_session["cpu_seconds"] == 12.5
    assert top_session["event"] == "ON CPU"

    io = state["io"]
    assert io["data_available"] is True
    assert io["stats"]["cache_hit_ratio"] == 95.79
    assert io["stats"]["physical_reads"] == 523103
    assert io["stats"]["physical_writes"] == 8800
    assert io["stats"]["logical_reads"] == 7269905
    assert io["top_segments"] == [{
        "owner": "AUDSYS",
        "object_name": "AUD$UNIFIED",
        "object_type": "TABLE PARTITION",
        "tablespace": "SYSAUX",
        "reads": 2200,
        "writes": 11900,
        "total_io": 14100,
    }]

    cache = state["cache"]
    assert cache["data_available"] is True
    assert cache["buffer_cache"]["hit_ratio"] == 95.79
    assert cache["buffer_cache"]["status"] == "excellent"
    assert cache["library_cache"]["hit_ratio"] == 93.76
    assert cache["library_cache"]["status"] == "good"
    assert cache["library_cache"]["pins"] == 1834838
    assert cache["library_cache"]["hits"] == 1686043
    assert cache["library_cache"]["reloads"] == 31157
    assert cache["buffer_cache"]["logical_reads"] == 7269905
    assert cache["buffer_cache"]["physical_reads"] == 523103

    metrics = state["performance_metrics"]
    assert metrics["data_available"] is True
    assert metrics["transactions_per_sec"] == 0.0
    assert metrics["executions_per_sec"] == 0.0
    assert metrics["avg_active_sessions"] == 0.0
    assert metrics["commits_per_sec"] == 100
    assert metrics["rollbacks_per_sec"] == 2
    assert metrics["db_time_per_sec"] is None

    recommendation = state["recommendations"][0]
    assert recommendation["priority"] == "medium"
    assert recommendation["category"] == "sql"
    assert recommendation["title"] == "Améliorer la réutilisation du code SQL"
    assert (
        recommendation["description"]
        == "Hard parse ratio: 7.9% (cible <3%). Utilisez des bind variables."
    )
    assert recommendation["action_type"] == "monitoring"
    assert recommendation["impact_score"] == 8
    assert recommendation["sql_script"] is not None
    assert "-- Requêtes avec hard parsing excessif" in recommendation["sql_script"]
    assert len(state["recommendations"]) == 1


@pytest.mark.parametrize(
    ("target", "memory_target", "expected"),
    [
        (None, None, None),       # nothing collected
        (0, 0, 0),                # both zero stays zero (Deynao parity)
        (0, 4096, 4096),          # AMM: memory_target wins
        (2048, 0, 2048),          # ASMM: sga_target wins
        (2048, 4096, 2048),       # ASMM wins over AMM
        (None, 4096, 4096),       # AMM only
        (2048, None, 2048),       # ASMM only
    ],
)
def test_effective_sga_target_resolution(target, memory_target, expected):
    """ASMM wins over AMM; zero stays zero; missing stays missing."""
    assert _effective_sga_target(target, memory_target) == expected


def test_build_performance_state_scores_barème_with_real_subscores():
    """The shared scorer owns the score; the five sub-scores carry real points."""
    # Arrange
    latest_by_domain = _performance_latest_by_domain()
    performance_payload = latest_by_domain["performance"]["payload"]
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_performance_state(latest_by_domain, now=now)

    # Assert
    health = state["health_indicators"]
    assert health["performance_score"] == score_domain(
        "performance", performance_payload
    )["score"]
    assert health["performance_score"] == 57
    assert health["data_quality"] == "full"
    assert health["score_computed_at"] == now.timestamp()
    assert set(health["performance_pedagogy"]) >= {
        "title", "description", "breakdown_note", "breakdown_note_en"
    }

    breakdown = health["performance_breakdown"]
    assert set(breakdown) == {"reactivity", "memory", "io", "sql", "contention"}
    # Available categories expose earned/max points; missing data stays null.
    assert breakdown["reactivity"]["score"] == 0.0
    assert breakdown["reactivity"]["max_score"] == 10.0
    assert breakdown["reactivity"]["available"] is True
    assert breakdown["memory"]["score"] == 12.0
    assert breakdown["memory"]["max_score"] == 12.0
    assert breakdown["sql"]["score"] == 12.0
    assert breakdown["sql"]["max_score"] == 20.0
    assert breakdown["sql"]["details"][0]["band"] == "hard parse 5-10%"
    for key in ("io", "contention"):
        assert breakdown[key]["score"] is None
        assert breakdown[key]["available"] is False
        assert breakdown[key]["status"] == "unknown"
    assert breakdown["reactivity"]["metrics"]["db_cpu_ratio"] == 1.89
    assert breakdown["memory"]["metrics"]["sga_used_pct"] == 95.17
    assert breakdown["sql"]["metrics"]["top_sql_count"] == 1
    assert breakdown["contention"]["metrics"]["wait_class_count"] == 2

    assert state["verdict_capped_attention"] is False
    assert state["verdict_cap_reason"] is None
    assert state["verdict_cap_components"] == []


def _bareme_full_payload():
    """A payload that earns 100/100 on every barème sub-criterion."""
    return {
        "sysmetric": [{"metric_name": "Average Active Sessions", "value": 1.0}],
        "cpu_count": {"value": 4},
        "ratios": {
            "db_cpu_ratio_pct": 85.0,
            "hard_parse_pct": 1.0,
            "buffer_cache_hit_pct": 95.0,
        },
        "sga": {"usage_pct": 60.0},
        "pga": {"cache_hit_pct": 97.0, "allocated_mb": 100.0, "target_mb": 512.0},
        "memory_symptoms": {"ora_04031_count": 0, "ora_04036_count": 0},
        "io_perf": {"avg_latency_ms": 0.5, "io_wait_pct": 5.0},
        "latch": {"hit_pct": 99.9},
        "waitstat": {"buffer_busy_pct": 0.2},
    }


@pytest.mark.parametrize(
    ("overrides", "expected"),
    [
        pytest.param({}, 100, id="all-bands-optimal"),
        pytest.param(
            {
                "sysmetric": [{"metric_name": "Average Active Sessions", "value": 12.0}],
                "ratios": {
                    "db_cpu_ratio_pct": 70.0,
                    "hard_parse_pct": 1.0,
                    "buffer_cache_hit_pct": 95.0,
                },
            },
            91,
            id="heavy-load-aas-3x-cpu-dbcpu-70",
        ),
        pytest.param(
            {
                "sysmetric": [{"metric_name": "Average Active Sessions", "value": 0.1}],
                "ratios": {
                    "db_cpu_ratio_pct": 5.0,
                    "hard_parse_pct": 1.0,
                    "buffer_cache_hit_pct": 95.0,
                },
            },
            100,
            id="light-load-cpu-ratio-not-significant",
        ),
        pytest.param(
            {
                "sga": {"usage_pct": 96.0},
                "memory_symptoms": {"ora_04031_count": 1, "ora_04036_count": 0},
            },
            89,
            id="sga-over-95-and-ora-04031",
        ),
        pytest.param(
            {
                "ratios": {
                    "db_cpu_ratio_pct": 85.0,
                    "hard_parse_pct": 12.0,
                    "buffer_cache_hit_pct": 95.0,
                },
            },
            86,
            id="hard-parse-12pct-soft-parse-88pct",
        ),
        pytest.param(
            {"io_perf": {"avg_latency_ms": 12.0, "io_wait_pct": 30.0}},
            88,
            id="io-latency-12ms-wait-score-from-latency",
        ),
        pytest.param(
            {"pga": {"cache_hit_pct": 100.0, "allocated_mb": 600.0, "target_mb": 512.0}},
            98,
            id="pga-over-allocation-penalty",
        ),
    ],
)
def test_score_performance_applies_deynao_bareme_bands(overrides, expected):
    """Each approved barème band maps to its documented point value."""
    # Arrange
    payload = _bareme_full_payload()
    payload.update(overrides)

    # Act
    score = score_domain("performance", payload)["score"]

    # Assert
    assert score == expected


@pytest.mark.parametrize(
    ("domains", "expected_state", "expected_available", "expected_unavailable"),
    [
        pytest.param(
            ("performance", "sessions", "waits", "instance", "recommendations"),
            "full", 5, [],
            id="all-five-sources-full",
        ),
        pytest.param(
            ("performance", "sessions"),
            "partial", 2, ["waits", "instance", "recommendations"],
            id="two-sources-partial",
        ),
        pytest.param(
            (), "none", 0,
            ["performance", "sessions", "waits", "instance", "recommendations"],
            id="no-sources-none",
        ),
    ],
)
def test_build_performance_state_coverage_tracks_available_sources(
    domains, expected_state, expected_available, expected_unavailable
):
    """Coverage counts only domains that actually carry a collector payload."""
    # Arrange
    full = _performance_latest_by_domain()
    latest_by_domain = {domain: full[domain] for domain in domains}
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_performance_state(latest_by_domain, now=now)

    # Assert
    coverage = state["coverage"]
    assert coverage["sources_total"] == 5
    assert coverage["sources_available"] == expected_available
    assert coverage["sources_unavailable"] == expected_unavailable
    assert coverage["coverage_state"] == expected_state
    assert set(coverage["unavailable_reasons"]) == set(expected_unavailable)
    assert state["health_indicators"]["data_quality"] == expected_state


def test_build_performance_state_exposes_explicit_unavailable_fields():
    """Uncollected metrics stay null/empty with data_available=False, never zero."""
    # Arrange
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_performance_state({}, now=now)

    # Assert
    assert state["coverage"]["coverage_state"] == "none"
    assert state["health_indicators"]["performance_score"] is None
    assert state["verdict_capped_attention"] is False
    assert state["verdict_cap_components"] == []

    sga = state["memory"]["sga"]
    assert sga["data_available"] is False
    assert sga["current_mb"] is None
    assert sga["used_pct"] is None
    assert sga["alert_level"] == "unknown"
    assert sga["summary_text"] == "— / — (Libre: —)"
    assert state["memory"]["pga"]["data_available"] is False
    assert state["memory"]["pga"]["allocated_mb"] is None

    current = state["sessions"]["current"]
    assert state["sessions"]["data_available"] is False
    assert current["max_sessions"] is None
    assert current["usage_pct"] is None

    cpu = state["cpu"]
    assert cpu["data_available"] is False
    assert cpu["usage"]["data_available"] is False
    assert cpu["usage"]["db_cpu_ratio"] is None
    assert cpu["usage"]["host_cpu_pct"] is None
    assert cpu["advanced_metrics"]["data_available"] is False
    assert cpu["advanced_metrics"]["aas"] is None

def test_score_performance_accepts_deynao_live_performance_details_shape():
    """Live Deynao performance-details (redacted) scores through parity adapter."""
    # Arrange
    import json
    from pathlib import Path

    fixture = Path(__file__).parent / "fixtures" / "deynao_performance_details_live_redacted.json"
    payload = json.loads(fixture.read_text(encoding="utf-8"))

    # Act
    result = score_domain("performance", payload)

    # Assert
    assert result["available"] is True
    assert result["score"] == 85
    criteria = result["details"]["criteria"]
    assert criteria["reactivity"]["score"] == 25.0
    assert criteria["reactivity"]["max_score"] == 25.0
    assert criteria["reactivity"]["metrics"]["cpu_ratio_gated_low_load"] is True
    assert criteria["memory"]["score"] == 24.0
    assert criteria["memory"]["max_score"] == 25.0
    assert criteria["io"]["score"] == 20.0
    assert criteria["io"]["max_score"] == 20.0
    assert criteria["sql"]["score"] == 6.0
    assert criteria["sql"]["max_score"] == 20.0
    assert criteria["contention"]["score"] == 10.0
    assert criteria["contention"]["max_score"] == 10.0


def test_build_performance_state_accepts_deynao_live_performance_details_shape():
    """Builder uses Deynao performance-details breakdown when collector shape absent."""
    # Arrange
    import json
    from pathlib import Path

    fixture = Path(__file__).parent / "fixtures" / "deynao_performance_details_live_redacted.json"
    payload = json.loads(fixture.read_text(encoding="utf-8"))
    now = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)

    # Act
    state = build_performance_state({"performance": {"payload": payload}}, now=now)

    # Assert
    assert state["health_indicators"]["performance_score"] == 85
    breakdown = state["health_indicators"]["performance_breakdown"]
    assert breakdown["reactivity"]["score"] == 25.0
    assert breakdown["memory"]["score"] == 24.0
    assert breakdown["io"]["score"] == 20.0
    assert breakdown["sql"]["score"] == 6.0
    assert breakdown["contention"]["score"] == 10.0


def test_score_domain_accepts_deynao_live_detail_payloads_p1():
    """Redacted live Deynao detail payloads map to expected domain scores."""
    # Arrange
    import json
    from pathlib import Path

    fixture = Path(__file__).parent / "fixtures" / "deynao_p1_domain_scores_live_redacted.json"
    payloads = json.loads(fixture.read_text(encoding="utf-8"))
    expected = {
        "capacity": 99,
        "performance": 85,
        "backups": 33,
        "security": 65,
        "journalisation": 75,
        "objects": 85,
        "locks": 100,
        "jobs": 100,
        "waits": 100,
        "files": 85,
        "processes": 100,
        "alerts": 92,
        "licensing": 42,
    }

    # Act / Assert
    for view, exp in expected.items():
        result = score_domain(view, payloads[view])
        assert result["available"] is True, view
        assert result["score"] == exp, view
        assert isinstance(result.get("details"), dict), view
        assert result["details"].get("source") == "deynao_detail", view


def test_score_alerts_accepts_deynao_realtime_redacted_fixture():
    """Deynao realtime aggregated payload should map through detail extractor."""
    from pathlib import Path
    import json

    fixture = Path(__file__).parent / "fixtures" / "deynao_alerts_realtime_live_redacted.json"
    payload = json.loads(fixture.read_text(encoding="utf-8"))
    result = score_domain("alerts", payload)
    assert result["available"] is True
    assert result["score"] == 92
    assert result["details"]["source"] == "deynao_detail"


def test_alerts_collector_aggregation_matches_deynao_p1_warning_case():
    """Raw V$DIAG_ALERT_EXT aggregation should approximate Deynao realtime P1 case."""
    from app.services.oracle.collectors.alerts import aggregate_alerts

    rows = []
    for _ in range(422):
        rows.append({"originating_timestamp": "2026-12-01 16:06:51", "message_level": 16,
                     "message_text": "Warning: setting deprecated parameter SQL_TRACE"})
    rows.append({"originating_timestamp": "2026-12-01 10:43:47", "message_level": 16,
                 "message_text": "TABLE AUDSYS.AUD$UNIFIED: ADDED INTERVAL PARTITION SYS_P2843"})
    rows.append({"originating_timestamp": "2026-12-01 10:43:46", "message_level": 16,
                 "message_text": "Opening pdb with Resource Manager plan: DEFAULT_PLAN"})
    rows.append({"originating_timestamp": "2026-12-01 10:43:45", "message_level": 8,
                 "message_text": "Accessing dba_registry_sqlpatch hit error: 65047"})

    payload = aggregate_alerts(rows)
    assert payload["summary"]["is_aggregated"] is True
    assert payload["summary"]["original_total"] == 425
    assert payload["summary"]["aggregated_count"] == 4
    assert payload["summary"]["warning_count"] == 1
    assert payload["health_score"]["score"] == 92
    assert payload["health_score"]["source"] == "oradbmon_aggregated_realtime"
    assert payload["metadata"]["aggregation_key_strategy"] == "ora_code_or_normalized_message"
    assert score_domain("alerts", payload)["score"] == 92


def test_alerts_aggregation_uses_ora_code_key_and_preserves_distinct_ora():
    """ORA codes should be stable aggregation keys and not collapse different ORA codes."""
    from app.services.oracle.collectors.alerts import aggregate_alerts

    rows = [
        {"originating_timestamp": "2026-12-02 10:00:00", "message_level": 1,
         "message_text": "ORA-00600: internal error code, arguments: [a]"},
        {"originating_timestamp": "2026-12-02 10:01:00", "message_level": 1,
         "message_text": "ORA-00600: internal error code, arguments: [b]"},
        {"originating_timestamp": "2026-12-02 10:02:00", "message_level": 1,
         "message_text": "ORA-07445: exception encountered: core dump [c]"},
    ]
    payload = aggregate_alerts(rows)
    codes = sorted(a["error_code"] for a in payload["alerts"])
    assert codes == ["ORA-00600", "ORA-07445"]
    ora600 = next(a for a in payload["alerts"] if a["error_code"] == "ORA-00600")
    assert ora600["aggregation_strategy"] == "ora_code"
    assert ora600["total_occurrences"] == 2


def test_score_alerts_accepts_deynao_ora00600_redacted_fixture():
    """Redacted Deynao realtime critical fixture should map through detail extractor."""
    from pathlib import Path
    import json

    fixture = Path(__file__).parent / "fixtures" / "deynao_alerts_realtime_ora00600_redacted.json"
    payload = json.loads(fixture.read_text(encoding="utf-8"))
    result = score_domain("alerts", payload)
    assert result["available"] is True
    assert result["score"] == 85
    assert result["details"]["source"] == "deynao_detail"


def test_score_domain_accepts_frozen_sync_reference_post_p1():
    """Frozen authenticated Deynao sync payloads remain score-compatible post-P1."""
    from pathlib import Path
    import json

    base = Path(__file__).parent / "fixtures"
    perf = json.loads((base / "deynao_performance_details_sync_2026-12-02_redacted.json").read_text(encoding="utf-8"))
    alerts = json.loads((base / "deynao_alerts_realtime_sync_2026-12-02_redacted.json").read_text(encoding="utf-8"))

    perf_res = score_domain("performance", perf)
    assert perf_res["available"] is True
    assert perf_res["score"] == 87
    assert perf_res["details"]["criteria"]["reactivity"]["score"] == 25.0
    assert perf_res["details"]["criteria"]["sql"]["score"] == 12.0

    alerts_res = score_domain("alerts", alerts)
    assert alerts_res["available"] is True
    assert alerts_res["score"] == 97
    assert alerts_res["details"]["source"] == "deynao_detail"


def test_score_security_uses_dormant_open_count_semantics():
    """Deynao comptes: dormant/never-logged-in on OPEN non-oracle users, not v$session absence."""
    result = score_domain("security", {
        "users": [{"account_status": "OPEN"} for _ in range(9)],
        "summary": {
            "defpwd_count": 0, "inactive_open_count": 1, "open_count": 9,
            "audit_trail": "NONE", "audit_sysops": "FALSE",
            "verify_function": None, "password_life_time": "180",
            "failed_login_attempts": "10", "elevated_count": 0, "public_dangerous_grants": 0,
        },
    })
    assert result["available"] is True
    assert result["details"]["comptes"]["score"] == 30
    assert result["score"] == 65


def test_score_jobs_zero_user_jobs_matches_deynao_planning():
    """Deynao gives 45/45 planning when there are 0 user jobs (no overdue)."""
    result = score_domain("jobs", {
        "summary": {
            "total_jobs": 0, "enabled_jobs": 0, "failed_jobs": 0, "broken_jobs": 0,
            "scheduled_jobs": 0, "late_jobs": 0, "running_jobs": 0,
        }
    })
    assert result["available"] is True
    assert result["score"] == 100
    assert result["details"]["failed_jobs"]["score"] == 55
    assert result["details"]["planification"]["score"] == 45


def test_build_performance_state_does_not_mutate_latest_by_domain():
    """The projection is pure: caller-owned snapshots survive the call unchanged."""
    # Arrange
    latest_by_domain = _performance_latest_by_domain()
    before = deepcopy(latest_by_domain)
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    build_performance_state(latest_by_domain, now=now)

    # Assert
    assert latest_by_domain == before


def test_dedupe_sysmetric_prefers_first_group_and_drops_group_id():
    """Collector fallback keeps one row per metric without leaking group_id."""
    # Arrange
    rows = [
        {"group_id": 2, "metric_name": "Average Active Sessions", "value": 1.5},
        {"group_id": 1, "metric_name": "Average Active Sessions", "value": 9.0},
        {"group_id": 2, "metric_name": "Host CPU Utilization (%)", "value": 12.0},
    ]

    # Act
    result = _dedupe_sysmetric(rows)

    # Assert
    assert result == [
        {"metric_name": "Average Active Sessions", "value": 1.5},
        {"metric_name": "Host CPU Utilization (%)", "value": 12.0},
    ]


def test_pick_windowed_metrics_keeps_first_row_and_skips_null_values():
    """Windowed v$metric pick honours SQL group preference and drops NULLs."""
    # Arrange — rows arrive pre-sorted: 60s groups (2, 18) before 15s (3).
    rows = [
        {"group_id": 2, "metric_name": "Average Active Sessions", "value": 0.5},
        {"group_id": 18, "metric_name": "Average Active Sessions", "value": 1.5},
        {"group_id": 18, "metric_name": "Buffer Cache Hit Ratio", "value": 100.0},
        {"group_id": 18, "metric_name": "Database Wait Time Ratio", "value": None},
        {"group_id": 3, "metric_name": "Database Wait Time Ratio", "value": 9.09},
    ]

    # Act
    picked = _pick_windowed_metrics(rows)

    # Assert — first row wins per name; NULL value does not block a later row.
    assert picked == {
        "Average Active Sessions": 0.5,
        "Buffer Cache Hit Ratio": 100.0,
        "Database Wait Time Ratio": 9.09,
    }


def test_performance_advanced_metrics_falls_back_to_cumulative_db_time():
    """Empty sysmetric still yields AAS from DB time, uptime and cpu_count."""
    # Arrange
    latest_by_domain = _performance_latest_by_domain()
    payload = latest_by_domain["performance"]["payload"]
    payload["sysmetric"] = []
    payload["time_model"] = {"db_time": 3_600_000_000, "db_cpu": 1_800_000_000}
    payload["cpu_count"] = {"value": 2}
    now = datetime(2026, 11, 24, 8, 35, tzinfo=timezone.utc)

    # Act
    state = build_performance_state(latest_by_domain, now=now)

    # Assert
    advanced = state["cpu"]["advanced_metrics"]
    assert advanced["aas"] == 2.0
    assert advanced["cpu_count"] == 2
    assert advanced["aas_ratio"] == 1.0  # decimal ratio (Deynao parity), not percent
    assert advanced["db_time_per_sec"] == 2.0
    assert advanced["uptime_seconds"] == 1800
    assert advanced["data_available"] is True


def test_cpu_usage_per_sec_and_response_time_come_from_sysmetric():
    """CPU Usage Per Sec and SQL Service Response Time feed usage (ms)."""
    # Arrange
    latest_by_domain = _performance_latest_by_domain()
    payload = latest_by_domain["performance"]["payload"]
    payload["sysmetric"] = [
        {"metric_name": "Host CPU Utilization (%)", "value": 5.0},
        {"metric_name": "CPU Usage Per Sec", "value": 0.42},
        {"metric_name": "SQL Service Response Time", "value": 0.015},
    ]
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_performance_state(latest_by_domain, now=now)

    # Assert
    usage = state["cpu"]["usage"]
    assert usage["cpu_usage_per_sec"] == 0.42
    assert usage["response_time_ms"] == 15.0
    assert usage["host_cpu_pct"] == 5.0


def test_wait_class_breakdown_keeps_top_six_with_one_decimal_shares():
    """Deynao keeps six classes; shares are one-decimal against the full total."""
    # Arrange: 8 classes, sorted by time desc as the collector returns them.
    classes = [
        {"wait_class": f"C{i}", "time_waited_s": value, "total_waits": 1}
        for i, value in enumerate([40.0, 30.0, 10.0, 8.0, 5.0, 3.0, 2.0, 2.0])
    ]
    latest_by_domain = _performance_latest_by_domain()
    latest_by_domain["waits"]["payload"] = {"wait_classes": classes}
    now = datetime(2026, 11, 24, 8, 31, tzinfo=timezone.utc)

    # Act
    state = build_performance_state(latest_by_domain, now=now)

    # Assert
    wait_classes = state["cpu"]["wait_classes"]
    assert wait_classes["total_wait_time_sec"] == 100.0  # full total, pre-cut
    assert [row["class"] for row in wait_classes["breakdown"]] == [
        "C0", "C1", "C2", "C3", "C4", "C5"
    ]
    assert [row["pct"] for row in wait_classes["breakdown"]] == [
        40.0, 30.0, 10.0, 8.0, 5.0, 3.0
    ]
