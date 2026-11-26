"""Deynao rule-engine parity for the Performance recommendations card.

Each rule is exercised as a gate test: fires with exact Deynao strings,
stays silent at the boundary, and never invents a row when the measured
component or its metric is unavailable (score-honesty).

The synthetic payloads reuse the real barème sub-builders via
``_performance_bareme`` so the tests stay coupled to production scoring.
"""

from __future__ import annotations

from typing import Any

from app.services.monitoring.parity import _performance_bareme
from app.services.monitoring.performance_reco import (
    build_performance_recommendations,
)

# Golden Deynao scripts (captured from the live API, byte-exact).
DEYNAO_SQL_SCRIPT_FR = (
    "-- Requêtes avec hard parsing excessif\n"
    "SELECT sql_id, executions, parse_calls, parse_pct, sql_text\n"
    "FROM (\n"
    "    SELECT sql_id,\n"
    "           executions,\n"
    "           parse_calls,\n"
    "           ROUND(parse_calls/GREATEST(executions,1)*100, 1) AS parse_pct,\n"
    "           SUBSTR(sql_text, 1, 100)                          AS sql_text\n"
    "    FROM   v$sql\n"
    "    WHERE  parse_calls > 100\n"
    "    AND    executions > 0\n"
    "    ORDER BY parse_calls DESC\n"
    ")\n"
    "WHERE ROWNUM <= 20;"
)
DEYNAO_SQL_SCRIPT_EN = (
    "-- Queries with excessive hard parsing\n"
    "SELECT sql_id, executions, parse_calls, parse_pct, sql_text\n"
    "FROM (\n"
    "    SELECT sql_id,\n"
    "           executions,\n"
    "           parse_calls,\n"
    "           ROUND(parse_calls/GREATEST(executions,1)*100, 1) AS parse_pct,\n"
    "           SUBSTR(sql_text, 1, 100)                          AS sql_text\n"
    "    FROM   v$sql\n"
    "    WHERE  parse_calls > 100\n"
    "    AND    executions > 0\n"
    "    ORDER BY parse_calls DESC\n"
    ")\n"
    "WHERE ROWNUM <= 20;"
)

DEYNAO_KEYS = {
    "priority",
    "severity",
    "category",
    "title",
    "description",
    "action",
    "sql_script",
    "sql_script_fr",
    "sql_script_en",
    "script_metadata",
    "impact_score",
    "impact_global",
    "action_type",
}


def _base_performance() -> dict[str, Any]:
    """A fully-measured snapshot where only the SQL rule fires."""
    return {
        "sga": {"usage_pct": 60.0},
        "pga": {"cache_hit_pct": 100.0, "allocated_mb": 100.0, "target_mb": 512.0},
        "ratios": {
            "buffer_cache_hit_pct": 96.0,
            "library_cache_hit_pct": 95.0,
            "hard_parse_pct": 7.9,
            "db_cpu_ratio_pct": 50.0,
        },
        "workarea": {"optimal": 1000, "onepass": 0, "multipass": 0},
        "sysmetric": [
            {"metric_name": "Average Active Sessions", "value": 0.5},
            {"metric_name": "Host CPU Utilization (%)", "value": 10.0},
        ],
        "cpu_count": {"value": 4},
        "io_perf": {"avg_latency_ms": 2.0, "io_wait_pct": 10.0},
        "latch": {"hit_pct": 99.9},
        "waitstat": {"buffer_busy_pct": 0.1},
        "memory_symptoms": {"ora_04031_count": 0, "ora_04036_count": 0},
    }


def _rows(**overrides: Any) -> list[dict[str, Any]]:
    performance = _base_performance()
    performance.update(overrides)
    return build_performance_recommendations(
        performance, _performance_bareme(performance)
    )


def _by_category(rows: list[dict[str, Any]], category: str) -> list[dict[str, Any]]:
    return [row for row in rows if row["category"] == category]


# --- contract ----------------------------------------------------------------


def test_every_row_honors_the_deynao_payload_contract():
    rows = _rows(
        sysmetric=[{"metric_name": "Average Active Sessions", "value": 12.0}],
        workarea={"optimal": 900, "onepass": 50, "multipass": 50},
        ratios={
            "buffer_cache_hit_pct": 70.0,
            "library_cache_hit_pct": 95.0,
            "hard_parse_pct": 7.9,
            "db_cpu_ratio_pct": 50.0,
        },
        io_perf={"avg_latency_ms": 6.0, "io_wait_pct": 10.0},
        latch={"hit_pct": 98.0},
    )
    assert rows, "the scenario must fire at least one rule"
    for row in rows:
        assert DEYNAO_KEYS <= set(row), set(row)
        assert row["priority"] == row["severity"]
        assert row["sql_script"] == row["sql_script_fr"]
        assert row["sql_script_metadata"] is row["script_metadata"]
        assert row["impact_global"] == 0
        assert row["script_metadata"]["oracle_min_version"] == "11.2"
        assert row["script_metadata"]["requires_sysdba"] is False
        assert row["script_metadata"]["requires_downtime"] is False
        assert isinstance(row["impact_score"], (int, float))
        assert row["sql_script"] and row["sql_script"].strip()
        assert row["sql_script_en"].strip()


def test_emission_order_follows_deynao():
    rows = _rows(
        sysmetric=[{"metric_name": "Average Active Sessions", "value": 12.0}],
        workarea={"optimal": 850, "onepass": 100, "multipass": 50},
        ratios={
            "buffer_cache_hit_pct": 70.0,
            "library_cache_hit_pct": 95.0,
            "hard_parse_pct": 7.9,
            "db_cpu_ratio_pct": 50.0,
        },
        io_perf={"avg_latency_ms": 6.0, "io_wait_pct": 10.0},
        latch={"hit_pct": 98.0},
    )
    assert [row["category"] for row in rows] == [
        "reactivity",
        "memory",
        "memory",
        "memory",
        "io",
        "sql",
        "contention",
    ]


def test_honesty_no_barème_and_unmeasured_component_produce_no_rows():
    performance = _base_performance()
    assert build_performance_recommendations(performance, None) == []
    assert build_performance_recommendations(performance, {}) == []
    # No latch/waitstat metric at all: contention stays unavailable.
    performance.pop("latch")
    performance.pop("waitstat")
    rows = build_performance_recommendations(
        performance, _performance_bareme(performance)
    )
    assert _by_category(rows, "contention") == []


# --- rule 1: reactivity ------------------------------------------------------


def test_reactivity_rule_fires_above_2x_with_deynao_sentence():
    rows = _rows(sysmetric=[{"metric_name": "Average Active Sessions", "value": 12.0}])
    assert [row["category"] for row in rows] == ["reactivity", "sql"]
    reactivity = rows[0]
    assert reactivity["title"] == "Optimiser la réactivité de la base"
    assert (
        reactivity["description"]
        == "AAS ratio: 3.0x CPUs. Un ratio >2x indique une saturation."
    )
    assert reactivity["action_type"] == "monitoring"
    assert "-- Top 10 sessions les plus actives" in reactivity["sql_script"]
    assert reactivity["script_metadata"]["estimated_duration"] == "15-30 min de diagnostic"


def test_reactivity_rule_silent_at_exactly_2x():
    rows = _rows(sysmetric=[{"metric_name": "Average Active Sessions", "value": 8.0}])
    assert _by_category(rows, "reactivity") == []


def test_reactivity_rule_silent_without_cpu_count():
    performance = _base_performance()
    performance["sysmetric"] = [
        {"metric_name": "Average Active Sessions", "value": 12.0}
    ]
    performance.pop("cpu_count")
    rows = build_performance_recommendations(
        performance, _performance_bareme(performance)
    )
    assert _by_category(rows, "reactivity") == []


# --- rules 2-3: PGA workarea -------------------------------------------------


def test_pga_multipass_rule_fires_and_yields_info_priority():
    rows = _rows(workarea={"optimal": 950, "onepass": 0, "multipass": 50})
    multipass = _by_category(rows, "memory")
    assert len(multipass) == 1
    assert multipass[0]["title"] == "Opérations PGA multi-pass détectées"
    assert (
        multipass[0]["description"]
        == "Des opérations utilisent plusieurs passes disque (5.00% multi-pass). "
        "Performance fortement dégradée."
    )
    # PGA cache hit is full (10/10): Deynao's band mapping yields info.
    assert multipass[0]["priority"] == "info"
    assert multipass[0]["action_type"] == "info"
    assert multipass[0]["script_metadata"]["estimated_duration"] == (
        "< 5 min pour ALTER SYSTEM (à chaud)"
    )


def test_pga_multipass_rule_silent_without_multipass():
    rows = _rows()
    assert _by_category(rows, "memory") == []


def test_pga_onepass_rule_fires_at_half_percent():
    rows = _rows(workarea={"optimal": 995, "onepass": 5, "multipass": 0})
    memory = _by_category(rows, "memory")
    assert len(memory) == 1
    assert memory[0]["title"] == "Opérations PGA one-pass détectées"
    assert (
        memory[0]["description"]
        == "0.5% des opérations workarea en one-pass (cible: <0.5%). Certaines "
        "opérations de tri/jointure utilisent le disque temporaire."
    )


def test_pga_onepass_rule_silent_below_half_percent():
    rows = _rows(workarea={"optimal": 996, "onepass": 4, "multipass": 0})
    assert _by_category(rows, "memory") == []


# --- rule 4: buffer cache ----------------------------------------------------


def test_buffer_rule_fires_below_80_with_high_priority():
    rows = _rows(
        ratios={
            "buffer_cache_hit_pct": 78.0,
            "library_cache_hit_pct": 95.0,
            "hard_parse_pct": 2.0,
            "db_cpu_ratio_pct": 50.0,
        }
    )
    assert [row["category"] for row in rows] == ["memory"]
    buffer = rows[0]
    assert buffer["title"] == "Buffer Cache à optimiser"
    assert (
        buffer["description"]
        == "Buffer Cache Hit Ratio à 78.0% (cible: >90%). Ce ratio cumulé depuis "
        "le démarrage indique des lectures disque fréquentes."
    )
    assert buffer["priority"] == "high"
    assert buffer["action_type"] == "planned"
    assert buffer["impact_score"] == 2  # memory 23/25: buffer sub earns 0/2
    assert "-- Segments avec le plus de lectures physiques" in buffer["sql_script"]


def test_buffer_rule_boundary_80_is_silent():
    rows = _rows(
        ratios={
            "buffer_cache_hit_pct": 80.0,
            "library_cache_hit_pct": 95.0,
            "hard_parse_pct": 2.0,
            "db_cpu_ratio_pct": 50.0,
        }
    )
    assert _by_category(rows, "memory") == []


def test_buffer_rule_fires_just_below_boundary():
    rows = _rows(
        ratios={
            "buffer_cache_hit_pct": 79.9,
            "library_cache_hit_pct": 95.0,
            "hard_parse_pct": 2.0,
            "db_cpu_ratio_pct": 50.0,
        }
    )
    assert len(_by_category(rows, "memory")) == 1


# --- rule 5: I/O latency -----------------------------------------------------


def test_io_rule_fires_at_5ms_and_above():
    rows = _rows(io_perf={"avg_latency_ms": 6.0, "io_wait_pct": 10.0})
    io = _by_category(rows, "io")
    assert len(io) == 1
    assert io[0]["title"] == "Latence I/O élevée"
    assert (
        io[0]["description"]
        == "Latence moyenne: 6.0ms (cible <5ms). I/O représente 10.0% des attentes."
    )
    assert io[0]["priority"] == "medium"
    assert "-- Top 10 fichiers avec latence élevée" in io[0]["sql_script"]
    assert io[0]["script_metadata"]["estimated_duration"] == (
        "Variable selon optimisations choisies"
    )


def test_io_rule_silent_below_5ms():
    rows = _rows(io_perf={"avg_latency_ms": 4.9, "io_wait_pct": 10.0})
    assert _by_category(rows, "io") == []


def test_io_rule_description_without_io_wait_part():
    rows = _rows(io_perf={"avg_latency_ms": 6.0})
    io = _by_category(rows, "io")
    assert len(io) == 1
    assert io[0]["description"] == "Latence moyenne: 6.0ms (cible <5ms)."


# --- rule 6: SQL hard parse ---------------------------------------------------


def test_sql_rule_matches_deynao_strings_at_7_9():
    rows = _rows()
    assert len(rows) == 1
    sql = rows[0]
    assert sql["priority"] == "medium"
    assert sql["severity"] == "medium"
    assert sql["category"] == "sql"
    assert sql["title"] == "Améliorer la réutilisation du code SQL"
    assert (
        sql["description"]
        == "Hard parse ratio: 7.9% (cible <3%). Utilisez des bind variables."
    )
    assert (
        sql["action"]
        == "Identifier les requêtes sans bind variables et modifier l'application"
    )
    assert sql["impact_score"] == 8  # 20 max - 12 earned
    assert sql["action_type"] == "monitoring"
    assert sql["script_metadata"]["estimated_duration"] == (
        "Variable selon nombre de SQL à optimiser"
    )
    assert "-- Requêtes avec hard parsing excessif" in sql["sql_script"]
    assert "-- Queries with excessive hard parsing" in sql["sql_script_en"]


def test_sql_rule_priority_high_when_component_is_hopeless():
    rows = _rows(
        ratios={
            "buffer_cache_hit_pct": 96.0,
            "library_cache_hit_pct": 95.0,
            "hard_parse_pct": 20.0,
            "db_cpu_ratio_pct": 50.0,
        }
    )
    sql = _by_category(rows, "sql")
    assert len(sql) == 1
    assert sql[0]["priority"] == "high"
    assert sql[0]["action_type"] == "planned"
    assert sql[0]["impact_score"] == 17  # 20 max - 3 earned


def test_sql_rule_description_rounds_to_one_decimal_like_deynao():
    """Deynao formats the description value to 1 decimal (live: 7.07 -> 7.1)."""
    rows = _rows(
        ratios={
            "buffer_cache_hit_pct": 96.0,
            "library_cache_hit_pct": 95.0,
            "hard_parse_pct": 7.09,
            "db_cpu_ratio_pct": 50.0,
        }
    )
    sql = _by_category(rows, "sql")
    assert len(sql) == 1
    assert (
        sql[0]["description"]
        == "Hard parse ratio: 7.1% (cible <3%). Utilisez des bind variables."
    )


def test_sql_rule_silent_at_or_below_target():
    assert _by_category(
        _rows(
            ratios={
                "buffer_cache_hit_pct": 96.0,
                "library_cache_hit_pct": 95.0,
                "hard_parse_pct": 3.0,
                "db_cpu_ratio_pct": 50.0,
            }
        ),
        "sql",
    ) == []
    assert _by_category(
        _rows(
            ratios={
                "buffer_cache_hit_pct": 96.0,
                "library_cache_hit_pct": 95.0,
                "hard_parse_pct": 2.9,
                "db_cpu_ratio_pct": 50.0,
            }
        ),
        "sql",
    ) == []


# --- rule 7: contention -------------------------------------------------------


def test_contention_rule_fires_on_latch_misses():
    rows = _rows(latch={"hit_pct": 98.5})
    contention = _by_category(rows, "contention")
    assert len(contention) == 1
    assert contention[0]["title"] == "Réduire la contention système"
    assert (
        contention[0]["description"]
        == "Latch hit ratio: 98.5% (cible >99%)."
    )
    assert contention[0]["priority"] == "medium"
    assert "-- Latches avec le plus de misses" in contention[0]["sql_script"]


def test_contention_rule_fires_on_buffer_busy_only():
    rows = _rows(waitstat={"buffer_busy_pct": 6.0})
    contention = _by_category(rows, "contention")
    assert len(contention) == 1
    assert contention[0]["description"] == "Buffer busy: 6.0%."


def test_contention_rule_silent_on_healthy_latches():
    rows = _rows()
    assert _by_category(rows, "contention") == []


def test_contention_rule_combined_description():
    rows = _rows(latch={"hit_pct": 98.0}, waitstat={"buffer_busy_pct": 6.0})
    contention = _by_category(rows, "contention")
    assert len(contention) == 1
    assert (
        contention[0]["description"]
        == "Latch hit ratio: 98.0% (cible >99%). Buffer busy: 6.0%."
    )


# --- guided two-step scripts (verification + application) --------------------


def _all_firing_rows() -> list[dict[str, Any]]:
    return _rows(
        sysmetric=[{"metric_name": "Average Active Sessions", "value": 12.0}],
        workarea={"optimal": 850, "onepass": 100, "multipass": 50},
        ratios={
            "buffer_cache_hit_pct": 70.0,
            "library_cache_hit_pct": 95.0,
            "hard_parse_pct": 7.9,
            "db_cpu_ratio_pct": 50.0,
        },
        io_perf={"avg_latency_ms": 6.0, "io_wait_pct": 10.0},
        latch={"hit_pct": 98.0},
    )


def test_every_script_guides_verification_and_application():
    rows = _all_firing_rows()
    assert len(rows) == 7, "the scenario must fire all seven rules"
    for row in rows:
        script = row["sql_script"]
        assert "ÉTAPE 1/2 — VÉRIFICATION" in script, row["title"]
        assert "ÉTAPE 2/2 — APPLICATION" in script, row["title"]
        assert "STEP 1/2 — VERIFICATION" in row["sql_script_en"], row["title"]
        assert "STEP 2/2 — APPLICATION" in row["sql_script_en"], row["title"]


def test_verification_block_keeps_the_deynao_script_verbatim():
    """The Deynao diagnostic script survives byte-identical inside step 1."""
    rows = _rows()
    sql = _by_category(rows, "sql")[0]
    assert DEYNAO_SQL_SCRIPT_FR in sql["sql_script"]
    assert DEYNAO_SQL_SCRIPT_EN in sql["sql_script_en"]


def test_application_step_is_dynamic_per_rule():
    """Each recommendation ships its own adapted application guidance."""
    rows = _all_firing_rows()
    scripts = [row["sql_script"] for row in rows]
    # 7 rules but multipass/one-pass intentionally share the PGA script.
    assert len(set(scripts)) == 6, "scripts must differ per rule family"
    by_title = {row["title"]: row["sql_script"] for row in rows}
    assert "ALTER SYSTEM KILL SESSION" in by_title["Optimiser la réactivité de la base"]
    assert "pga_aggregate_target" in by_title["Opérations PGA multi-pass détectées"]
    assert "pga_aggregate_target" in by_title["Opérations PGA one-pass détectées"]
    assert "db_cache_size" in by_title["Buffer Cache à optimiser"]
    assert "disk_reads" in by_title["Latence I/O élevée"]
    assert "cursor_sharing" in by_title["Améliorer la réutilisation du code SQL"]
    assert "v$session_wait" in by_title["Réduire la contention système"]
