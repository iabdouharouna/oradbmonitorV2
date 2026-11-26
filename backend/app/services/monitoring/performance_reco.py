"""Rule-based performance recommendations, Deynao parity.

Reproduces the fallback rules emitted inside Deynao's
``get_performance_score_details`` (bundle ``api.cp313-win_amd64.pyd``):
each measured component can emit one practical DBA recommendation with a
ready-to-run SQL script. Raw ADDM/advisor findings are deliberately not
part of this payload (Deynao parity).

Contract (matches Deynao's transformed payload, verified live):
priority, severity, category, title, description, action, sql_script,
sql_script_fr, sql_script_en, script_metadata, impact_score,
impact_global, action_type.

SCORE-HONESTY: a component that is not available in the barème, or a
missing metric, never produces a recommendation — nothing is invented.

Inferred gates (documented, live-validated against Deynao snapshots):
buffer cache fires below 80% (85.2% and 82.04% stayed silent on Deynao)
and buffer-busy fires at >= 5% (barème zero band).
"""

from __future__ import annotations

from typing import Any, Callable

# --- local helpers (standalone on purpose: parity imports us, no cycle) ---


def _num(value: object) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _dict(value: object) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _sysmetric_value(rows: object, name: str) -> float | None:
    if not isinstance(rows, list):
        return None
    for row in rows:
        if isinstance(row, dict) and row.get("metric_name") == name:
            return _num(row.get("value"))
    return None


def _workarea_pct(count: object, total: float) -> float | None:
    value = _num(count)
    if value is None or total <= 0:
        return None
    return round(value / total * 100, 2)


# --- SQL scripts (FR/EN comments, shared bodies extracted from Deynao) -----

_TOP_SESSIONS_SQL = """SELECT sid, serial#, username, program, sql_id, event, wait_class, seconds_in_wait
FROM (
    SELECT s.sid, s.serial#, s.username, s.program,
           s.sql_id, s.event, s.wait_class, s.seconds_in_wait
    FROM   v$session s
    WHERE  s.status = 'ACTIVE'
    AND    s.type = 'USER'
    AND    s.wait_class != 'Idle'
    ORDER BY s.seconds_in_wait DESC
)
WHERE ROWNUM <= 10;"""

_WORKAREA_SQL = """SELECT name, value
FROM v$sysstat
WHERE name LIKE 'workarea executions%'
ORDER BY name;"""

_PGA_ADVICE_SQL = """SELECT pga_target_for_estimate/1024/1024 as target_mb,
       estd_pga_cache_hit_percentage as hit_pct,
       estd_overalloc_count as overalloc
FROM v$pga_target_advice
WHERE pga_target_factor BETWEEN 0.5 AND 2
ORDER BY pga_target_factor;"""

_BUFFER_POOL_SQL = """SELECT name, physical_reads, db_block_gets, consistent_gets,
       ROUND((1 - physical_reads/(db_block_gets + consistent_gets + 0.001))*100, 2) as hit_ratio
FROM v$buffer_pool_statistics;"""

_SEGMENT_READS_SQL = """SELECT owner, object_name, object_type, physical_reads
FROM (
    SELECT owner, object_name, object_type, value AS physical_reads
    FROM   v$segment_statistics
    WHERE  statistic_name = 'physical reads'
    AND    value > 10000
    ORDER BY value DESC
)
WHERE ROWNUM <= 10;"""

_FILE_LATENCY_SQL = """SELECT name, phyrds, avg_read_ms
FROM (
    SELECT f.name,
           s.phyrds,
           ROUND(s.readtim/GREATEST(s.phyrds,1), 2) AS avg_read_ms
    FROM   v$filestat s
    JOIN   v$datafile f ON s.file# = f.file#
    WHERE  s.phyrds > 1000
    ORDER BY s.readtim/GREATEST(s.phyrds,1) DESC
)
WHERE ROWNUM <= 10;"""

_HARD_PARSE_SQL = """SELECT sql_id, executions, parse_calls, parse_pct, sql_text
FROM (
    SELECT sql_id,
           executions,
           parse_calls,
           ROUND(parse_calls/GREATEST(executions,1)*100, 1) AS parse_pct,
           SUBSTR(sql_text, 1, 100)                          AS sql_text
    FROM   v$sql
    WHERE  parse_calls > 100
    AND    executions > 0
    ORDER BY parse_calls DESC
)
WHERE ROWNUM <= 20;"""

_LATCH_SQL = """SELECT name, gets, misses, hit_pct
FROM (
    SELECT name,
           gets,
           misses,
           ROUND((gets-misses)/GREATEST(gets,1)*100, 2) AS hit_pct
    FROM   v$latch
    WHERE  misses > 0
    ORDER BY misses DESC
)
WHERE ROWNUM <= 10;"""


def _script(*comments_and_body: str) -> str:
    """Join comment lines and a shared SQL body with newlines."""
    return "\n".join(comments_and_body)


# --- guided two-step scripts (verification Deynao block + application) ------
#
# Step 1 embeds Deynao's diagnostic script verbatim (byte-parity preserved as
# a substring); step 2 is v2-only guidance so the DBA can apply the fix.
# Divergence from Deynao: user-requested "verify AND apply" workflow.

_VERIFY_HEADER_FR = "-- ═══ ÉTAPE 1/2 — VÉRIFICATION : confirmer le diagnostic ═══"
_VERIFY_HEADER_EN = "-- ═══ STEP 1/2 — VERIFICATION: confirm the diagnosis ═══"
_APPLY_HEADER_FR = "-- ═══ ÉTAPE 2/2 — APPLICATION : corriger la cause ═══"
_APPLY_HEADER_EN = "-- ═══ STEP 2/2 — APPLICATION: fix the root cause ═══"


def _guided_script(
    verify_fr: str, verify_en: str, apply_fr: str, apply_en: str
) -> tuple[str, str]:
    """Wrap the Deynao verification block and a rule-specific application step."""
    script_fr = (
        f"{_VERIFY_HEADER_FR}\n{verify_fr}\n\n"
        f"{_APPLY_HEADER_FR}\n{apply_fr}"
    )
    script_en = (
        f"{_VERIFY_HEADER_EN}\n{verify_en}\n\n"
        f"{_APPLY_HEADER_EN}\n{apply_en}"
    )
    return script_fr, script_en


_APPLY_REACTIVITY_FR = """-- 1) SQL les plus longs (candidats à optimisation) :
SELECT sql_id, ROUND(elapsed_time/GREATEST(executions,1)/1000000, 2) AS avg_elapsed_s,
       executions, ROUND(cpu_time/1000000, 1) AS cpu_s, SUBSTR(sql_text, 1, 100) AS sql_text
FROM (
    SELECT sql_id, elapsed_time, executions, cpu_time, sql_text
    FROM   v$sql
    WHERE  executions > 0
    ORDER BY elapsed_time DESC
)
WHERE ROWNUM <= 10;

-- 2) Optimiser ces requêtes (index, réécriture, pagination) ou, si une session
--    est bloquante et que l'arrêt est justifié, décommenter :
-- ALTER SYSTEM KILL SESSION 'sid,serial#' IMMEDIATE;"""

_APPLY_REACTIVITY_EN = """-- 1) Longest-running SQL (optimization candidates):
SELECT sql_id, ROUND(elapsed_time/GREATEST(executions,1)/1000000, 2) AS avg_elapsed_s,
       executions, ROUND(cpu_time/1000000, 1) AS cpu_s, SUBSTR(sql_text, 1, 100) AS sql_text
FROM (
    SELECT sql_id, elapsed_time, executions, cpu_time, sql_text
    FROM   v$sql
    WHERE  executions > 0
    ORDER BY elapsed_time DESC
)
WHERE ROWNUM <= 10;

-- 2) Tune these queries (indexes, rewrite, pagination) or, if one session is
--    blocking and the kill is justified, uncomment:
-- ALTER SYSTEM KILL SESSION 'sid,serial#' IMMEDIATE;"""

_APPLY_PGA_FR = """-- 1) Choisir la cible conseillée dans v$pga_target_advice (Étape 1) :
--    le plus petit facteur avec estd_overalloc_count = 0.
-- 2) Appliquer à chaud (exemple 2G — adapter à la ligne conseillée) :
-- ALTER SYSTEM SET pga_aggregate_target = 2G SCOPE=BOTH;
-- 3) En parallèle, optimiser les requêtes coûteuses (tris/jointures volumineux)
--    listées par la requête Étape 1 (workarea executions)."""

_APPLY_PGA_EN = """-- 1) Pick the advised target in v$pga_target_advice (step 1):
--    smallest factor with estd_overalloc_count = 0.
-- 2) Apply online (2G example — adapt to the advised row):
-- ALTER SYSTEM SET pga_aggregate_target = 2G SCOPE=BOTH;
-- 3) In parallel, tune the expensive queries (large sorts/joins)
--    listed by the step 1 query (workarea executions)."""

_APPLY_BUFFER_FR = """-- 1) Créer un index sur les segments les plus lus (Étape 1) — exemple :
-- CREATE INDEX <schema>.<table>_idx ON <table>(<colonnes_requises>);
-- 2) Ou, si la SGA le permet (SHOW PARAMETER sga_target / db_cache_size),
--    augmenter le Buffer Cache (exemple 2G, à adapter) :
-- ALTER SYSTEM SET db_cache_size = 2G SCOPE=BOTH;"""

_APPLY_BUFFER_EN = """-- 1) Create an index on the hottest segments (step 1) — example:
-- CREATE INDEX <schema>.<table>_idx ON <table>(<columns>);
-- 2) Or, if the SGA allows it (SHOW PARAMETER sga_target / db_cache_size),
--    increase the Buffer Cache (2G example, adapt it):
-- ALTER SYSTEM SET db_cache_size = 2G SCOPE=BOTH;"""

_APPLY_IO_FR = """-- 1) SQL les plus gourmands en lectures disque :
SELECT sql_id, disk_reads, executions,
       ROUND(disk_reads/GREATEST(executions,1)) AS reads_per_exec,
       SUBSTR(sql_text, 1, 100) AS sql_text
FROM (
    SELECT sql_id, disk_reads, executions, sql_text
    FROM   v$sql
    WHERE  disk_reads > 0
    ORDER BY disk_reads DESC
)
WHERE ROWNUM <= 10;

-- 2) Actions : optimiser ces SQL (index), améliorer le stockage (SSD/NVMe,
--    SAN) ou augmenter le Buffer Cache (voir reco Buffer Cache)."""

_APPLY_IO_EN = """-- 1) Most disk-read hungry SQL:
SELECT sql_id, disk_reads, executions,
       ROUND(disk_reads/GREATEST(executions,1)) AS reads_per_exec,
       SUBSTR(sql_text, 1, 100) AS sql_text
FROM (
    SELECT sql_id, disk_reads, executions, sql_text
    FROM   v$sql
    WHERE  disk_reads > 0
    ORDER BY disk_reads DESC
)
WHERE ROWNUM <= 10;

-- 2) Actions: tune these SQL (indexes), improve storage (SSD/NVMe, SAN)
--    or increase the Buffer Cache (see Buffer Cache reco)."""

_APPLY_SQL_FR = """-- 1) SQL exécutés une seule fois avec littéraux (candidats bind variables) :
SELECT sql_id, parse_calls, executions, SUBSTR(sql_text, 1, 200) AS sql_text
FROM (
    SELECT sql_id, parse_calls, executions, sql_text
    FROM   v$sql
    WHERE  executions <= 5
    AND    parse_calls > 10
    ORDER BY parse_calls DESC
)
WHERE ROWNUM <= 20;

-- 2) Corriger l'application : remplacer les littéraux par des bind variables.
--    Option temporaire à évaluer (partage de curseurs) :
-- ALTER SYSTEM SET cursor_sharing = FORCE SCOPE=BOTH;"""

_APPLY_SQL_EN = """-- 1) Single-execution SQL with literals (bind variable candidates):
SELECT sql_id, parse_calls, executions, SUBSTR(sql_text, 1, 200) AS sql_text
FROM (
    SELECT sql_id, parse_calls, executions, sql_text
    FROM   v$sql
    WHERE  executions <= 5
    AND    parse_calls > 10
    ORDER BY parse_calls DESC
)
WHERE ROWNUM <= 20;

-- 2) Fix the application: replace literals with bind variables.
--    Temporary option to evaluate (cursor sharing):
-- ALTER SYSTEM SET cursor_sharing = FORCE SCOPE=BOTH;"""

_APPLY_CONTENTION_FR = """-- 1) Wait events en cours liés aux latches / buffer busy :
SELECT w.event, w.p1, w.p2, w.p3, w.seconds_in_wait, w.sid, s.sql_id
FROM   v$session_wait w
LEFT JOIN v$session s ON w.sid = s.sid
WHERE  w.event LIKE 'latch%'
   OR  w.event LIKE 'buffer busy%'
ORDER BY w.seconds_in_wait DESC;

-- 2) Selon le latch concerné : réduire les accès concurrents (index sur les
--    colonnes de "cache buffers chains", traitement par lots, répartition)."""

_APPLY_CONTENTION_EN = """-- 1) Current wait events related to latches / buffer busy:
SELECT w.event, w.p1, w.p2, w.p3, w.seconds_in_wait, w.sid, s.sql_id
FROM   v$session_wait w
LEFT JOIN v$session s ON w.sid = s.sid
WHERE  w.event LIKE 'latch%'
   OR  w.event LIKE 'buffer busy%'
ORDER BY w.seconds_in_wait DESC;

-- 2) Depending on the latch: reduce concurrent access (indexes on
--    "cache buffers chains" columns, batching, spreading the load)."""


# --- script metadata (requires/duration/prerequisites, verbatim FR + EN) ----

_META_REACTIVITY: dict[str, Any] = {
    "requires_sysdba": False,
    "requires_downtime": False,
    "estimated_duration": "15-30 min de diagnostic",
    "prerequisites_fr": (
        "Accès à V$SYSMETRIC, V$SYS_TIME_MODEL, V$SESSION. Identifier les top SQL "
        "via V$SQL (ORDER BY ELAPSED_TIME DESC) — vues V$ standard, gratuites. "
        "Une AAS élevée peut être normale en charge — comparer avec la baseline "
        "historique."
    ),
    "prerequisites_en": (
        "Access to V$SYSMETRIC, V$SYS_TIME_MODEL, V$SESSION. Identify top SQL via "
        "V$SQL (ORDER BY ELAPSED_TIME DESC) — standard V$ views, free. High AAS "
        "may be normal under load — compare with historical baseline."
    ),
    "oracle_min_version": "11.2",
}

_META_PGA: dict[str, Any] = {
    "requires_sysdba": False,
    "requires_downtime": False,
    "estimated_duration": "< 5 min pour ALTER SYSTEM (à chaud)",
    "prerequisites_fr": (
        "Consulter v$pga_target_advice pour identifier la valeur cible optimale "
        "(estd_overalloc_count = 0 souhaitable). Vérifier la RAM disponible — la "
        "PGA doit rester compatible avec SGA + processus système. Une optimisation "
        "des requêtes coûteuses (top SQL avec gros sorts/joins) peut souvent "
        "réduire le besoin en PGA."
    ),
    "prerequisites_en": (
        "Consult v$pga_target_advice to identify optimal target value "
        "(estd_overalloc_count = 0 desirable). Verify available RAM — PGA must "
        "remain compatible with SGA + system processes. Optimizing expensive "
        "queries (top SQL with large sorts/joins) can often reduce PGA needs."
    ),
    "oracle_min_version": "11.2",
}

_META_IO: dict[str, Any] = {
    "requires_sysdba": False,
    "requires_downtime": False,
    "estimated_duration": "Variable selon optimisations choisies",
    "prerequisites_fr": (
        "Identifier les top requêtes consommatrices d'I/O via V$SQL ORDER BY "
        "DISK_READS DESC (vue V$ standard, gratuite). Optimisations possibles : "
        "ajout d'index, optimisation SQL, augmentation du buffer cache, ou "
        "amélioration du stockage sous-jacent."
    ),
    "prerequisites_en": (
        "Identify top I/O-consuming queries via V$SQL ORDER BY DISK_READS DESC "
        "(standard V$ view, free). Possible optimizations: index addition, SQL "
        "tuning, buffer cache increase, or underlying storage improvement."
    ),
    "oracle_min_version": "11.2",
}

_META_SQL: dict[str, Any] = {
    "requires_sysdba": False,
    "requires_downtime": False,
    "estimated_duration": "Variable selon nombre de SQL à optimiser",
    "prerequisites_fr": (
        "Identifier les top hard-parses via v$sqlarea (executions=1 nombreuses). "
        "Causes typiques : SQL avec littéraux dynamiques (utiliser bind "
        "variables), shared_pool sous-dimensionné, ou cursor_sharing mal configuré."
    ),
    "prerequisites_en": (
        "Identify top hard parses via v$sqlarea (numerous executions=1). Typical "
        "causes: SQL with dynamic literals (use bind variables), undersized "
        "shared_pool, or misconfigured cursor_sharing."
    ),
    "oracle_min_version": "11.2",
}

_META_CONTENTION: dict[str, Any] = {
    "requires_sysdba": False,
    "requires_downtime": False,
    "estimated_duration": "Variable selon nature de la contention",
    "prerequisites_fr": (
        "Analyser les wait events spécifiques (latch: cache buffers chains, buffer "
        "busy waits, etc.) via v$session_wait. Les solutions varient selon le type "
        "de contention — consulter Oracle Performance Tuning Guide."
    ),
    "prerequisites_en": (
        "Analyze specific wait events (latch: cache buffers chains, buffer busy "
        "waits, etc.) via v$session_wait. Solutions vary by contention type — "
        "refer to Oracle Performance Tuning Guide."
    ),
    "oracle_min_version": "11.2",
}


# --- shared shaping ---------------------------------------------------------


def _impact_number(value: float) -> float | int:
    return int(value) if float(value).is_integer() else round(value, 2)


def _component_view(bareme: dict[str, Any], key: str) -> dict[str, Any] | None:
    """Return impact/priority inputs for one measured component, else None."""
    categories = _dict(bareme.get("categories"))
    category = _dict(categories.get(key))
    score = _num(category.get("score"))
    if not category.get("available") or score is None:
        return None
    maximum = _num(category.get("max")) or _num(category.get("max_score")) or 0.0
    if maximum <= 0:
        return None
    return {
        "category": category,
        "score": score,
        "max": maximum,
        "impact": _impact_number(maximum - score),
        "ratio": score / maximum,
    }


def _sub_ratio(view: dict[str, Any], label: str) -> float | None:
    """Ratio earned/max for one barème sub-criterion, None when unavailable."""
    for detail in view["category"].get("details") or []:
        if _dict(detail).get("label") != label:
            continue
        points = _num(detail.get("points"))
        maximum = _num(detail.get("max_points"))
        if points is None or maximum is None or maximum <= 0:
            return None
        return points / maximum
    return None


def _priority_for(ratio: float) -> str:
    if ratio < 0.5:
        return "high"
    if ratio < 1:
        return "medium"
    return "info"


def _action_type_for(priority: str) -> str:
    return {"high": "planned", "medium": "monitoring", "info": "info"}.get(
        priority, "monitoring"
    )


def _make_reco(
    *,
    category: str,
    view: dict[str, Any],
    ratio: float,
    title_fr: str,
    title_en: str,
    description_fr: str,
    description_en: str,
    action_fr: str,
    action_en: str,
    script_fr: str,
    script_en: str,
    metadata: dict[str, Any],
) -> dict[str, Any]:
    """Assemble one Deynao-shaped recommendation row."""
    priority = _priority_for(ratio)
    return {
        "priority": priority,
        "severity": priority,
        "category": category,
        "title": title_fr,
        "description": description_fr,
        "action": action_fr,
        "sql_script": script_fr,
        "sql_script_fr": script_fr,
        "sql_script_en": script_en,
        "script_metadata": metadata,
        "sql_script_metadata": metadata,
        "impact_score": view["impact"],
        "impact_global": 0,
        "action_type": _action_type_for(priority),
        "title_en": title_en,
        "description_en": description_en,
        "action_en": action_en,
    }


# --- rules (Deynao emission order: reactivity, memory, io, sql, contention) -


def _reactivity_reco(
    performance: dict[str, Any], bareme: dict[str, Any]
) -> dict[str, Any] | None:
    view = _component_view(bareme, "reactivity")
    aas = _sysmetric_value(performance.get("sysmetric"), "Average Active Sessions")
    cpu_count = _num(_dict(performance.get("cpu_count")).get("value"))
    if view is None or aas is None or not cpu_count:
        return None
    ratio = aas / cpu_count
    if ratio <= 2:
        return None
    script_fr, script_en = _guided_script(
        _script("-- Top 10 sessions les plus actives", _TOP_SESSIONS_SQL),
        _script("-- Top 10 most active sessions", _TOP_SESSIONS_SQL),
        _APPLY_REACTIVITY_FR,
        _APPLY_REACTIVITY_EN,
    )
    return _make_reco(
        category="reactivity",
        view=view,
        ratio=view["ratio"],
        title_fr="Optimiser la réactivité de la base",
        title_en="Optimize database responsiveness",
        description_fr=(
            f"AAS ratio: {ratio:.1f}x CPUs. Un ratio >2x indique une saturation."
        ),
        description_en=(
            f"AAS ratio: {ratio:.1f}x CPUs. A ratio >2x indicates saturation."
        ),
        action_fr=(
            "Identifier les sessions actives consommatrices et optimiser les "
            "requêtes longues"
        ),
        action_en=(
            "Identify consuming active sessions and optimize long-running queries"
        ),
        script_fr=script_fr,
        script_en=script_en,
        metadata=_META_REACTIVITY,
    )


def _workarea_view(
    performance: dict[str, Any], bareme: dict[str, Any]
) -> tuple[dict[str, Any] | None, dict[str, Any], float, float | None, float | None]:
    view = _component_view(bareme, "memory")
    workarea = _dict(performance.get("workarea"))
    optimal = _num(workarea.get("optimal"))
    onepass = _num(workarea.get("onepass"))
    multipass = _num(workarea.get("multipass"))
    counts = [value for value in (optimal, onepass, multipass) if value is not None]
    total = sum(counts)
    return view, workarea, total, onepass, multipass


def _pga_multipass_reco(
    performance: dict[str, Any], bareme: dict[str, Any]
) -> dict[str, Any] | None:
    view, _, total, _, multipass = _workarea_view(performance, bareme)
    if view is None or multipass is None or multipass <= 0 or total <= 0:
        return None
    pct = _workarea_pct(multipass, total)
    if pct is None:
        return None
    sub = _sub_ratio(view, "PGA cache hit")
    script_fr, script_en = _guided_script(
        _script(
            "-- Vérifier les exécutions workarea",
            _WORKAREA_SQL,
            "-- Recommandation PGA Oracle",
            _PGA_ADVICE_SQL,
        ),
        _script(
            "-- Check workarea executions",
            _WORKAREA_SQL,
            "-- Oracle PGA recommendation",
            _PGA_ADVICE_SQL,
        ),
        _APPLY_PGA_FR,
        _APPLY_PGA_EN,
    )
    return _make_reco(
        category="memory",
        view=view,
        ratio=sub if sub is not None else view["ratio"],
        title_fr="Opérations PGA multi-pass détectées",
        title_en="PGA multi-pass operations detected",
        description_fr=(
            f"Des opérations utilisent plusieurs passes disque ({pct:.2f}% "
            "multi-pass). Performance fortement dégradée."
        ),
        description_en=(
            f"Operations using multiple disk passes ({pct:.2f}% multi-pass). "
            "Severely degraded performance."
        ),
        action_fr=(
            "Évaluer l'augmentation de PGA_AGGREGATE_TARGET via v$pga_target_advice "
            "et identifier les requêtes coûteuses (tris/jointures volumineux) à "
            "optimiser en parallèle"
        ),
        action_en=(
            "Evaluate PGA_AGGREGATE_TARGET increase via v$pga_target_advice and "
            "identify expensive queries (large sorts/joins) to optimize in parallel"
        ),
        script_fr=script_fr,
        script_en=script_en,
        metadata=_META_PGA,
    )


def _pga_onepass_reco(
    performance: dict[str, Any], bareme: dict[str, Any]
) -> dict[str, Any] | None:
    view, _, total, onepass, _ = _workarea_view(performance, bareme)
    if view is None or onepass is None or total <= 0:
        return None
    pct = _workarea_pct(onepass, total)
    if pct is None or pct < 0.5:
        return None
    sub = _sub_ratio(view, "PGA cache hit")
    script_fr, script_en = _guided_script(
        _script(
            "-- Vérifier les exécutions workarea",
            _WORKAREA_SQL,
            "-- Recommandation PGA Oracle",
            _PGA_ADVICE_SQL,
        ),
        _script(
            "-- Check workarea executions",
            _WORKAREA_SQL,
            "-- Oracle PGA recommendation",
            _PGA_ADVICE_SQL,
        ),
        _APPLY_PGA_FR,
        _APPLY_PGA_EN,
    )
    return _make_reco(
        category="memory",
        view=view,
        ratio=sub if sub is not None else view["ratio"],
        title_fr="Opérations PGA one-pass détectées",
        title_en="PGA one-pass operations detected",
        description_fr=(
            f"{pct}% des opérations workarea en one-pass (cible: <0.5%). Certaines "
            "opérations de tri/jointure utilisent le disque temporaire."
        ),
        description_en=(
            f"{pct}% of workarea operations in one-pass (target: <0.5%). Some "
            "sort/join operations use temporary disk."
        ),
        action_fr=(
            "Consulter v$pga_target_advice pour évaluer si augmenter "
            "PGA_AGGREGATE_TARGET serait bénéfique"
        ),
        action_en=(
            "Check v$pga_target_advice to evaluate if increasing "
            "PGA_AGGREGATE_TARGET would be beneficial"
        ),
        script_fr=script_fr,
        script_en=script_en,
        metadata=_META_PGA,
    )


def _buffer_reco(
    performance: dict[str, Any], bareme: dict[str, Any]
) -> dict[str, Any] | None:
    view = _component_view(bareme, "memory")
    buffer_hit = _num(_dict(performance.get("ratios")).get("buffer_cache_hit_pct"))
    if view is None or buffer_hit is None or buffer_hit >= 80:
        return None
    sub = _sub_ratio(view, "Buffer cache hit")
    script_fr, script_en = _guided_script(
        _script(
            "-- Vérifier les statistiques du Buffer Cache",
            _BUFFER_POOL_SQL,
            "-- Segments avec le plus de lectures physiques",
            _SEGMENT_READS_SQL,
        ),
        _script(
            "-- Check Buffer Cache statistics",
            _BUFFER_POOL_SQL,
            "-- Segments with the most physical reads",
            _SEGMENT_READS_SQL,
        ),
        _APPLY_BUFFER_FR,
        _APPLY_BUFFER_EN,
    )
    return _make_reco(
        category="memory",
        view=view,
        ratio=sub if sub is not None else view["ratio"],
        title_fr="Buffer Cache à optimiser",
        title_en="Buffer Cache needs optimization",
        description_fr=(
            f"Buffer Cache Hit Ratio à {buffer_hit}% (cible: >90%). Ce ratio cumulé "
            "depuis le démarrage indique des lectures disque fréquentes."
        ),
        description_en=(
            f"Buffer Cache Hit Ratio at {buffer_hit}% (target: >90%). This "
            "cumulative ratio since startup indicates frequent disk reads."
        ),
        action_fr=(
            "Augmenter DB_CACHE_SIZE ou ajouter des index sur les tables les plus "
            "accédées"
        ),
        action_en=(
            "Increase DB_CACHE_SIZE or add indexes on most accessed tables"
        ),
        script_fr=script_fr,
        script_en=script_en,
        metadata=_META_PGA,
    )


def _io_reco(
    performance: dict[str, Any], bareme: dict[str, Any]
) -> dict[str, Any] | None:
    view = _component_view(bareme, "io")
    io_perf = _dict(performance.get("io_perf"))
    latency = _num(io_perf.get("avg_latency_ms"))
    io_wait = _num(io_perf.get("io_wait_pct"))
    if view is None or latency is None or latency < 5:
        return None
    if io_wait is None:
        description_fr = f"Latence moyenne: {latency}ms (cible <5ms)."
        description_en = f"Average latency: {latency}ms (target <5ms)."
    else:
        description_fr = (
            f"Latence moyenne: {latency}ms (cible <5ms). I/O représente "
            f"{io_wait}% des attentes."
        )
        description_en = (
            f"Average latency: {latency}ms (target <5ms). I/O represents "
            f"{io_wait}% of waits."
        )
    script_fr, script_en = _guided_script(
        _script("-- Top 10 fichiers avec latence élevée", _FILE_LATENCY_SQL),
        _script("-- Top 10 files with high latency", _FILE_LATENCY_SQL),
        _APPLY_IO_FR,
        _APPLY_IO_EN,
    )
    return _make_reco(
        category="io",
        view=view,
        ratio=view["ratio"],
        title_fr="Latence I/O élevée",
        title_en="High I/O latency",
        description_fr=description_fr,
        description_en=description_en,
        action_fr=(
            "Vérifier le stockage (disques, SAN, NFS). Considérer SSD/NVMe ou "
            "augmenter le Buffer Cache."
        ),
        action_en=(
            "Check storage (disks, SAN, NFS). Consider SSD/NVMe or increase "
            "Buffer Cache."
        ),
        script_fr=script_fr,
        script_en=script_en,
        metadata=_META_IO,
    )


def _sql_reco(
    performance: dict[str, Any], bareme: dict[str, Any]
) -> dict[str, Any] | None:
    view = _component_view(bareme, "sql")
    hard_parse = _num(_dict(performance.get("ratios")).get("hard_parse_pct"))
    if view is None or hard_parse is None or hard_parse <= 3:
        return None
    script_fr, script_en = _guided_script(
        _script("-- Requêtes avec hard parsing excessif", _HARD_PARSE_SQL),
        _script("-- Queries with excessive hard parsing", _HARD_PARSE_SQL),
        _APPLY_SQL_FR,
        _APPLY_SQL_EN,
    )
    return _make_reco(
        category="sql",
        view=view,
        ratio=view["ratio"],
        title_fr="Améliorer la réutilisation du code SQL",
        title_en="Improve SQL code reuse",
        description_fr=(
            f"Hard parse ratio: {hard_parse:.1f}% (cible <3%). Utilisez des bind "
            "variables."
        ),
        description_en=(
            f"Hard parse ratio: {hard_parse:.1f}% (target <3%). Use bind variables."
        ),
        action_fr=(
            "Identifier les requêtes sans bind variables et modifier l'application"
        ),
        action_en="Identify queries without bind variables and modify application",
        script_fr=script_fr,
        script_en=script_en,
        metadata=_META_SQL,
    )


def _contention_reco(
    performance: dict[str, Any], bareme: dict[str, Any]
) -> dict[str, Any] | None:
    view = _component_view(bareme, "contention")
    latch_hit = _num(_dict(performance.get("latch")).get("hit_pct"))
    buffer_busy = _num(_dict(performance.get("waitstat")).get("buffer_busy_pct"))
    latch_problem = latch_hit is not None and latch_hit < 99
    busy_problem = buffer_busy is not None and buffer_busy >= 5
    if view is None or not (latch_problem or busy_problem):
        return None
    if latch_problem and busy_problem:
        description_fr = (
            f"Latch hit ratio: {latch_hit}% (cible >99%). Buffer busy: "
            f"{buffer_busy}%."
        )
        description_en = (
            f"Latch hit ratio: {latch_hit}% (target >99%). Buffer busy: "
            f"{buffer_busy}%."
        )
    elif latch_problem:
        description_fr = f"Latch hit ratio: {latch_hit}% (cible >99%)."
        description_en = f"Latch hit ratio: {latch_hit}% (target >99%)."
    else:
        description_fr = f"Buffer busy: {buffer_busy}%."
        description_en = f"Buffer busy: {buffer_busy}%."
    script_fr, script_en = _guided_script(
        _script("-- Latches avec le plus de misses", _LATCH_SQL),
        _script("-- Latches with the most misses", _LATCH_SQL),
        _APPLY_CONTENTION_FR,
        _APPLY_CONTENTION_EN,
    )
    return _make_reco(
        category="contention",
        view=view,
        ratio=view["ratio"],
        title_fr="Réduire la contention système",
        title_en="Reduce system contention",
        description_fr=description_fr,
        description_en=description_en,
        action_fr=(
            "Identifier les latches en contention et optimiser les accès concurrents"
        ),
        action_en="Identify latches in contention and optimize concurrent access",
        script_fr=script_fr,
        script_en=script_en,
        metadata=_META_CONTENTION,
    )


_RULES: tuple[Callable[[dict[str, Any], dict[str, Any]], dict[str, Any] | None], ...] = (
    _reactivity_reco,
    _pga_multipass_reco,
    _pga_onepass_reco,
    _buffer_reco,
    _io_reco,
    _sql_reco,
    _contention_reco,
)


def build_performance_recommendations(
    performance: dict[str, Any],
    bareme: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    """Emit the Deynao fallback rules that fire for this snapshot.

    Pure and total: unmeasured components or missing metrics simply produce
    no rows (score-honesty), never placeholder values.
    """
    if not bareme:
        return []
    rows: list[dict[str, Any]] = []
    for rule in _RULES:
        row = rule(performance, bareme)
        if row is not None:
            rows.append(row)
    return rows
