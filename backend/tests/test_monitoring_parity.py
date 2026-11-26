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
            }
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
            "database": {"log_mode": "ARCHIVELOG"},
            "redo": [{"members": 1} for _ in range(3)],
            "warnings": [],
        }),
        "alerts": snapshot({
            "window_hours": 24,
            "alerts": [{"message_level": 16} for _ in range(6)],
        }),
        "storage": snapshot({
            "datafiles": [{} for _ in range(2)],
            "redo_logs": [{"members": 1} for _ in range(3)],
            "controlfiles": [{} for _ in range(2)],
        }),
        "backup": snapshot({"jobs": [], "last_success": None}),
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
            "features": [{} for _ in range(38)],
            "options": [{} for _ in range(90)],
        }),
        "objects": snapshot({"invalid_objects": [{}]}),
        "locks": snapshot({"summary": {"blocking_locks": 0}, "blocked_sessions": []}),
        "jobs": snapshot({"summary": {
            "total_jobs": 0, "enabled_jobs": 0, "running_jobs": 0,
            "broken_jobs": 0, "failed_jobs": 0,
        }}),
        "waits": snapshot({"wait_classes": [{"time_waited_s": 4.25}]}),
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
        "summary": {"blocking_locks": 3}, "blocked_sessions": [],
    })  # score 70
    latest["jobs"] = snapshot({
        "summary": {"failed_jobs": 5, "broken_jobs": 0, "running_jobs": 0},
    })  # score 50
    latest["waits"] = snapshot({
        "wait_classes": [{"time_waited_s": 2700}],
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
        "licensing": 42,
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
        "capacity": 100,
        "backups": 36,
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
        "licensing": 42,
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
    assert state["alerts"]["critical"] == 0
    assert state["alerts"]["warning"] == 0
    assert state["alerts"]["info"] == 6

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
        ("backups", 36),
        ("jobs", 50),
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
        "surveillance": 5,
        "optimization": 4,
        "total": 12,
    }


def test_score_domain_accepts_collector_aliases_and_rejects_missing_payload():
    """Collector domain names dispatch to their Deynao view scorers safely."""
    # Arrange
    cases = [
        ("backup", {"jobs": [], "last_success": None}, 36),
        ("logging", {"database": {"log_mode": "ARCHIVELOG"},
                     "redo": [{"members": 2}] * 3}, 100),
        ("storage", {"redo_logs": [{"members": 2}], "controlfiles": [{}]}, 100),
        ("sessions", {"summary": {"blocked_sessions": 0}}, 100),
        ("licenses", {"features": [], "options": []}, 0),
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
    # Arrange: 13h before ``now`` is fresh under the supplied clock but stale
    # under the real 2026 clock, so this proves ``now`` is actually forwarded.
    payload = {"jobs": [], "last_success": "2020-01-01T23:00:00Z"}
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
            },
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
    assert memory["components"] == []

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

    io = state["io"]
    assert io["data_available"] is True
    assert io["stats"]["cache_hit_ratio"] == 95.79
    assert io["stats"]["physical_reads"] is None
    assert io["top_segments"] == []

    cache = state["cache"]
    assert cache["data_available"] is True
    assert cache["buffer_cache"]["hit_ratio"] == 95.79
    assert cache["buffer_cache"]["status"] == "excellent"
    assert cache["library_cache"]["hit_ratio"] == 93.76
    assert cache["library_cache"]["status"] == "good"
    assert cache["library_cache"]["pins"] is None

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
    assert cpu["advanced_metrics"]["uptime_seconds"] is None
    assert cpu["wait_classes"]["data_available"] is False
    assert cpu["wait_classes"]["breakdown"] == []
    assert cpu["wait_classes"]["total_wait_time_sec"] is None
    assert cpu["top_sessions"]["data_available"] is False
    assert cpu["top_sessions"]["sessions"] == []

    assert state["io"]["data_available"] is False
    assert state["io"]["stats"]["cache_hit_ratio"] is None
    assert state["io"]["stats"]["physical_reads"] is None
    assert state["cache"]["data_available"] is False
    assert state["cache"]["buffer_cache"]["status"] == "unknown"
    assert state["cache"]["library_cache"]["status"] == "unknown"

    metrics = state["performance_metrics"]
    assert metrics["data_available"] is False
    assert metrics["transactions_per_sec"] is None
    assert metrics["commits_per_sec"] is None
    assert metrics["db_time_per_sec"] is None
    assert state["recommendations"] == []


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
    assert advanced["aas_ratio"] == 100.0
    assert advanced["db_time_per_sec"] == 2.0
    assert advanced["uptime_seconds"] == 1800
    assert advanced["data_available"] is True
