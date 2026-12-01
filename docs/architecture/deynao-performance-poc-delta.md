# POC Performance — Delta Deynao vs oradbmon (P-P3)

**Date** : 2026-12-01  
**Session** : `.tmp/sessions/2026-12-01-deynao-backend-parity/`  
**Evidence** : `evidence/api_active/api_supervision_performance-details.json`, `evidence/api_active/api_supervision_global-health.json`, `evidence/trace_dbsnmp_sid_active.trc` (19548 lignes), `evidence/vsql_dbsnmp.json`

## 1. Résumé exécutif

| | Deynao live | oradbmon (code actuel) | Verdict |
|---|---|---|---|
| Score perf | **85/100** | `score_performance`/`_performance_bareme` prêt mais **entrée shape différente** | **Écart d'intégration (shape)** + écarts de seuils à confirmer |
| Breakdown | 5 critères 25/25/20/20/10 (reactivity,memory,io,sql,contention) | 5 critères 25/25/20/20/10 mêmes noms | **Noms/poids OK** |
| Nommage | `reactivity` | `reactivity` en barème, mais `details.criteria` historique exposait `latence` (doc) | **Doc corrigée; vérifier API parity** |
| Source data | Vue supervision Deynao (SQL internes .pyd) | Collecteurs `backend/app/services/oracle/collectors/*.py` + `parity.py` | **Parité par observation, pas par source binaire** |

## 2. Breakdown champ-à-champ (live Deynao = référence)

### 2.1 Réactivité (25/25) — excellent
| Sous-métrique | Deynao live | oradbmon `_bareme_reactivity_sub` | Delta |
|---|---:|---|---|
| AAS | 0 | `sysmetric['Average Active Sessions']` | OK (source V$SYSMETRIC) |
| CPU count | 2 | `cpu_count.value` | OK |
| AAS ratio | 0.0 | `aas/cpu_count` | OK |
| AAS score | 15/15 | 15 si ratio<1 | **OK** |
| DB CPU ratio | 0.2% | `ratios.db_cpu_ratio_pct` (V$SYS_TIME_MODEL) | **OK** |
| CPU score | 10/10 | 10 si light_load (aas/cpu<0.25 ou aas<0.5) | **OK** (gate low-load confirmé live: `cpu_ratio_gated_low_load=true`) |

### 2.2 Mémoire (24/25) — excellent
| Sous-métrique | Deynao live | oradbmon `_bareme_memory_sub` | Delta |
|---|---:|---|---|
| SGA score | 4/5 | sga_pct>95→2, 85-95→4, 50-85→5, <50→4 | **Écart**: live donne 4/5 avec `sga_dashboard_pct=94.4, sga_used_pct=94.0` → tombe dans 85-95 = 4 pts, **OK** |
| PGA score | 10/10 | basé sur `pga.cache_hit_pct` + pénalité over-allocation | **Écart de sémantique**: live expose `pga_optimal_pct=100.0, pga_efficiency_score=10, pga_allocation_penalty=0`. Notre code utilise `cache_hit_pct` (PGA cache hit) et pénalité alloc/target. Nom/semantique proches mais pas identiques → **à valider** |
| Buffer score | 2/2 | buffer_cache_hit_pct >=90→2 | **OK** (92.7%) |
| Symptômes | 8/8 | ORA-04031>0→0, ORA-04036>0→3, sinon 8 (si `memory_symptoms` dispo) | **OK** (0/0, window 15min) |

### 2.3 I/O (20/20) — excellent
| Sous-métrique | Deynao live | oradbmon `_bareme_io_sub` | Delta |
|---|---:|---|---|
| Latence | 0.03ms → 12/12 | <1ms→12 | **OK** |
| IO wait % | 84.6% → 8/8 | wait_points = 8*factor(latency) ; latency<5→factor 1.0→8 | **OK** (modulé par latence, confirmé) |

### 2.4 SQL (6/20) — critical
| Sous-métrique | Deynao live | oradbmon `_bareme_sql_sub` | Delta |
|---|---:|---|---|
| Hard parse ratio | 11.28% → 3/12 | 10-20%→3 | **OK** |
| Soft parse ratio | 88.72% → 3/8 | dérivé 100-hard; 80-90%→3 | **OK** |

### 2.5 Contention (10/10) — excellent
| Sous-métrique | Deynao live | oradbmon `_bareme_contention_sub` | Delta |
|---|---:|---|---|
| Latch hit ratio | 99.95% → 6/6 | >=99.5→6 | **OK** |
| Buffer busy % | 0.0% → 4/4 | <1%→4 | **OK** |

## 3. Écarts principaux

### E1 — Shape d'entrée (bloquant intégration, pas scoring)
- `score_performance`/`_performance_bareme` attendent un **payload collecteur brut** (`sysmetric,cpu_count,ratios,sga,pga,memory_symptoms,io_perf,latch,waitstat,...`).
- Deynao `performance-details` est un **payload UI enrichi** (`memory.sga/pga, cpu.usage/advanced_metrics/wait_classes, io.stats, cache.*, performance_metrics, health_indicators.performance_breakdown`). 
- **Impact** : on ne peut pas scorer directement la réponse Deynao live sans adaptateur. Nos collecteurs doivent produire le shape attendu par `_performance_bareme`, ou il faut un adaptateur `deynao_performance_details -> collector_shape`.

### E2 — Sémantique PGA (à confirmer)
- Deynao live: `pga_optimal_pct=100.0, pga_efficiency_score` (workarea optimal % / efficacité). 
- oradbmon: `pga.cache_hit_pct` + pénalité over-allocation. 
- Risque: sur une instance avec spill multipass mais bon cache hit, divergence. **Action**: capturer cas avec onepass/multipass.

### E3 — Couverture `memory_symptoms`
- Notre code donne 8/8 par défaut si `memory_symptoms` absent? Non: renvoie `indisponible` (points=None, exclu du max). Deynao live montre `symptoms_available=true` et score 8/8. 
- **Action**: s'assurer que le collecteur performance alimente `memory_symptoms` (ORA-04031/04036 depuis alert log/diag) ou marquer unavailable proprement.

### E4 — IO wait %
- Deynao: `io_wait_pct=84.6` avec score 8/8 car latence excellente (facteur 1.0). Notre formule: `wait_points = round(8.0 * factor,2)` — **identique**. Confirmé.

### E5 — Nommage API/contrat
- `health_indicators.performance_breakdown` : noms de catégories OK (`reactivity,memory,io,sql,contention`). 
- `score_performance.details.criteria` (oradbmon parity) utilise `reactivity/memory/io/sql/contention` aussi (vu dans code). OK.
- Frontend types attendent `SupervisionPerformanceBreakdown.{reactivity,memory,io,sql,contention}` — OK.

## 4. Mapping SQL (collecteurs oradbmon ↔ métriques Deynao)

| Métrique Deynao | Source SQL oradbmon (collecteur) | Statut |
|---|---|---|
| AAS | V$SYSMETRIC 'Average Active Sessions' | [CODE] |
| DB CPU ratio | V$SYS_TIME_MODEL (DB CPU / DB time) | [CODE] |
| SGA used/free | V$SGAINFO / V$SGASTAT | [CODE] |
| PGA alloc/target/limit/cache hit | V$PGASTAT, V$SQL_WORKAREA_HISTOGRAM | [CODE] |
| Buffer cache hit | V$SYSSTAT physical/logical reads | [CODE] |
| ORA-04031/04036 | V$DIAG_ALERT_EXT / X$DBGALERTEXT (fenêtre 15min) | [À VÉRIFIER collecteur] |
| Avg read latency ms | V$SYSTEM_EVENT 'db file sequential read' | [CODE] |
| IO wait % | V$SYSTEM_WAIT_CLASS User I/O / total | [CODE] |
| Hard/soft parse % | V$SYSSTAT parse count (hard)/(total) | [CODE] |
| Latch hit ratio | V$LATCH gets/misses | [CODE] |
| Buffer busy % | V$WAITSTAT / V$SYSTEM_EVENT buffer busy waits | [CODE] |

## 5. Recommandations (prochain patch, hors POC doc-only)

1. **Adaptateur de forme** : ajouter `adapt_deynao_performance_details(payload) -> collector_shape` ou faire scorer `_performance_bareme` depuis les deux shapes (détection). Priorité POC.
2. **PGA** : aligner sur `optimal_pct` / workarea non-spill quand disponible; conserver fallback `cache_hit_pct`.
3. **memory_symptoms** : brancher collecte ORA-04031/04036 15min dans collector performance; exposer `symptoms_available`.
4. **Tests de parité live** : fixture JSON = `evidence/api_active/api_supervision_performance-details.json` (redactée) + assertion score/breakdown attendus.
5. **Ne pas modifier les seuils** sans capture multi-cas (cas nominal observé = conforme).

## 6. Verdict faisabilité POC Performance

**Faisable avec confiance élevée.** Les 5 critères/poids/seuils principaux observés correspondent au barème implémenté dans `parity.py`. Les écarts restants sont d'intégration (shape payload, PGA semantics, symptoms source) — pas de blocage architectural. A1+A2 fournissent la traçabilité SQL nécessaire.
