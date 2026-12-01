# Référentiel métriques Deynao — oradbmon (POC Performance + tous domaines)

> **Statut** : v1 (POC) — 2026-12-01  
> **Portée** : 14 domaines de score Deynao + score global + états dérivés (overview/performance).  
> **Sources** : `backend/app/services/monitoring/parity.py` (3101 lignes, engine pur), `backend/app/services/oracle/collectors/*.py` (SQL read-only), `backend/tests/test_monitoring_parity.py`, contrats `docs/architecture/monitoring-api-contract-mvp.md`, evidence live A1/A2 (`.tmp/sessions/2026-12-01-deynao-backend-parity/evidence/`).

## Légende de preuve

| Tag | Signification |
|---|---|
| **[CODE]** | Confirmé par le code `parity.py` / collecteurs oradbmon (source de vérité implémentée). |
| **[TEST]** | Confirmé par fixtures/tests de parité (`test_monitoring_parity.py`). |
| **[LIVE-A1]** | Confirmé par capture live Deynao (API `/api/supervision/*`, V$SQL dbsnmp). |
| **[LIVE-A2]** | Confirmé par trace DBMS_MONITOR/V$DIAG_TRACE_FILE_CONTENTS (session Deynao sid 54). |
| **[INFÉRÉ]** | Inféré (noms/strings `.pyd`, comportement observé) — à confirmer par capture supplémentaire. |
| **[À CAPTURER]** | Non encore capturé sur cas réel. |

> **Règle anti-fabrication** : aucune métrique inventée. Si donnée absente, le moteur renvoie `available=false`, `score=null`.

## 1. Modèle global de scoring

### 1.1 Poids des vues (dénominateur = 108)

| Vue (view) | Poids | Domaine collecteur | Route |
|---|---:|---|---|
| capacity | 20 | capacity | supervision-capacity |
| backups | 20 | backup | supervision-backups |
| performance | 15 | performance | supervision-performance |
| security | 10 | security | supervision-security |
| journalisation | 10 | logging | supervision-logging |
| objects | 8 | objects | supervision-objects |
| locks | 5 | locks | supervision-locks |
| jobs | 3 | jobs | supervision-jobs |
| waits | 3 | waits | supervision-waits |
| files | 3 | storage | supervision-files |
| processes | 1 | sessions | supervision-processes |
| alerts | 10 | alerts | supervision-oracle-alerts |
| licensing | 0 | licenses | supervision-licensing (indice informatif, **hors dénominateur**) |

**[CODE]** `VIEW_WEIGHTS`, `DOMAIN_TO_VIEW`, `compute_global_health`.

### 1.2 Formule score global

```
global_score = round( Σ(score_i × weight_i) / Σ(weight_i_disponibles_non_nuls_hors_licensing) )
```
- Arrondi `round` Python, clamp 0..100 via `_score()`. **[CODE]**
- `available_weight` = somme des poids des vues avec `score != None && available==true && weight>0`.
- Si aucune vue pondérée disponible → `global_score = null`.

### 1.3 Bandes / verdicts

| Bande | Condition | Label |
|---|---|---|
| excellent | score >= 80 | Excellent |
| good | 60 <= score < 80 | Bon |
| warning | 40 <= score < 60 | Attention |
| critical | score < 40 | Critique |
| unknown | score null | — |

**[CODE]** `_score_band`.

### 1.4 Verdict borné (bounding)

- `base_verdict = band(global_score)`.
- Une raison de borne existe si : `score < 40` (kind=`critical`) **ou** `verdict_capped_attention==true` (kind=`capped`).
- Si `base_verdict ∈ {excellent,good}` **et** au moins une raison existe → `status = warning`, `verdict_bounded=true`.
- `verdict_bound_reasons` triées par `(kind != critical, score)` (les critiques d'abord, puis score ascendant). **[CODE]**

### 1.5 Sémantique MISSING

- Donnée requise absente/invalide → `available=false, score=null, details=null` (`_unavailable()`).
- Jamais de score fabriqué. **[CODE][TEST]**

---

## 2. Domaine Performance (POC) — poids 15

### 2.1 Objectif
Mesurer la réactivité et la santé performance (mémoire, I/O, SQL, contention) via un barème en 5 critères / 100 points.

### 2.2 Entrées (collector `performance.py`)

| Source | Champs principaux | Vue/SQL Oracle (read-only) | Statut |
|---|---|---|---|
| SGA | `memory.sga.{current_mb,used_mb,free_mb,free_pct,used_pct}` | `V$SGAINFO` (Free SGA Memory Available, SGA Size) | [CODE][LIVE-A1] |
| PGA | `memory.pga.{aggregate_target,aggregate_limit,alloc_mb,used_mb,excessive,workarea_max_multipass,workarea_spill_pct,workarea_spill_count}` | `V$PGASTAT`, `V$PGASTAT` workarea, `V$SYSSTAT` workarea executions | [CODE][LIVE-A1] |
| SGA advisory | `memory.advisory.sga.{sga_est_mb,estd_phys_reads,estd_db_time,factor_size}` | `V$SGA_TARGET_ADVICE` | [CODE] |
| Latence I/O | `io_latency_ms` / `io_latency` (ms) | `V$SYSTEM_EVENT` (db file sequential read, avg wait ms) | [CODE][LIVE-A1] |
| Sysstat | `sysstat.db_time,db_cpu,physical_reads,logical_reads,buffer_gets,hard_parses,parse_count_total,...` | `V$SYSSTAT`, `V$SYS_TIME_MODEL` | [CODE][LIVE-A1] |
| Wait classes | `wait_classes` | `V$SYSTEM_WAIT_CLASS` | [CODE][LIVE-A1] |
| System event | `system_event` | `V$SYSTEM_EVENT` | [CODE] |
| Redo | `redo.switches_per_hour`, `redo.log_switches_1h/24h` | `V$LOG_HISTORY` | [CODE] |
| Segments/top | `top_segments_*` | `V$SEGMENT_STATISTICS` / DBA segments | [CODE] |

> **Note A1** : V$SQL capture montre requêtes Deynao dbsnmp actives (`V$RMAN_CONFIGURATION`, `dba_registry`, `V$CONTROLFILE`, `V$LOG_HISTORY`, `V$LOCK`, `V$SYSTEM_EVENT`/sysstat patterns...). Fichier : `evidence/vsql_dbsnmp.json`.

### 2.3 Barème Performance (100 pts) — **confirmé live**

| Critère | Max | Règle (confirmée Deynao live + code) | Source |
|---|---:|---|---|
| **Réactivité DB** | 25 | AAS vs CPUs (15) + DB CPU ratio (10) ; gate low-load sur cpu ratio | V$SYS_TIME_MODEL, V$OSSTAT |
| **Efficacité Mémoire** | 25 | SGA(5) + PGA(10) + Buffer Cache(2) + Symptômes ORA-04031/04036 <15min(8) | V$SGAINFO/V$SGASTAT, V$PGASTAT, V$SYSSTAT, alert log |
| **Efficacité I/O** | 20 | Latence disque (12) + IO wait % (8) | V$SYSTEM_EVENT, V$SYSTEM_WAIT_CLASS |
| **Efficacité SQL** | 20 | Hard parse ratio (12) + Soft parse ratio (8) | V$SYSSTAT (parse count hard/total) |
| **Contention** | 10 | Latch hit ratio (6) + buffer busy % (4) | V$LATCH, V$SYSSTAT/V$WAITCLASSMETRIC |

**[CODE][LIVE-A1]** Confirmé par `api_supervision_performance-details` live : `health_indicators.performance_breakdown` retourne exactement ces 5 critères (25/25/20/20/10) avec sous-métriques (aas, db_cpu_ratio, sga_dashboard_pct, pga_optimal_pct, buffer_hit_ratio, ora_04031/04036, avg_read_latency_ms, io_wait_pct, hard/soft_parse_ratio, latch_hit_ratio, buffer_busy_pct).

### 2.4 Sortie (contrat oradbmon parity + contrat Deynao live)

**oradbmon `parity.score_performance`** :
```json
{"score":0-100|null,"available":true|false,"details":{"earned":{...},"max":{...},"criteria":{...}}}
```

**Deynao live `GET /api/supervision/performance-details` (confirmé)** :
- `health_indicators.performance_score` (int)
- `health_indicators.performance_breakdown.{reactivity,memory,io,sql,contention}` avec `score,max_score,status` + sous-métriques
- sections data: `memory.{sga,pga}`, `cpu.{usage,advanced_metrics,wait_classes,top_sql}`, `io.{stats,top_segments}`, `cache.{buffer_cache,library_cache}`, `performance_metrics.*`, `recommendations[]`, `coverage.*`

> **Écart de nommage** : Deynao live expose `reactivity/memory/io/sql/contention` ; notre `parity.py` historique expose `latence/memoire/io/sql/contention`. **A aligner dans le POC** (mapping).

### 2.5 Evidence POC (live) — recapture session active

- **A1 V$SQL** : `evidence/vsql_dbsnmp.json` (200 SQL, `Deynao-Supervision-RO`).
- **A1 API (session active conn_1793615877904)** : `evidence/api_active/*.json` — **11/11 en 200** : status, status-fast, extended, global-health, **performance-details**, dba-overview, waits-details, jobs-details, locks-details, processes-details, security-details.
- **A2 trace** : `evidence/trace_dbsnmp_sid_active.trc` (**19 548 lignes**, tracefile `FREE_ora_20607.trc`, DBMS_MONITOR sur sid 53 Deynao-Supervision-RO) — confirme faisabilité A2 sur fenêtre réelle.
- **Instantané live observé** : `global-health.global_score=78`, `status=warning`, `verdict_bounded=true` ; breakdown: capacity 99, **performance 85**, backups 33 (capped `rpo_archivelog_critical`), security 65, journalisation 75, objects 85, locks 100, jobs 100, waits 100, files 85, processes 100, alerts 92, licensing 42(w0).

**Performance live (Deynao)** : score 85/100 — reactivity 25/25 (AAS 0, cpu_ratio gated low load), memory 24/25 (SGA 4/5, PGA 10/10, buffer 2/2, symptoms 8/8), io 20/20 (read 0.03ms, io_wait 84.6%), **sql 6/20 (hard parse 11.28%, soft 88.72%)**, contention 10/10.

### 2.6 Écarts / actions POC

| ID | Écart | Statut | Action |
|---|---|---|---|
| P-P1 | endpoints 4xx/5xx sans session active | **Résolu** par recapture session active | garder précondition session |
| P-P2 | nommage critères (`reactivity` vs `latence`) | **Ouvert** | aligner `parity.py`/contrat oradbmon sur breakdown Deynao live |
| P-P3 | nos `_performance_bareme` vs breakdown live Deynao | **Ouvert (critique)** | comparer champ-à-champ, ajuster pondérations/sous-scores pour matcher Deynao |
| P-P4 | SQL 6/20 dû à hard parse 11.28% | **Observé** | valider avec payload + V$SYSSTAT ; vérifier seuils hard/soft identiques |

---

## 3. Capacité — poids 20

**Formule** : `score = 100 - Σ(size_gb × base × type_factor)` par tablespace non-TEMP. **[CODE]**

| Classe | Condition |
|---|---|
| critical | marge basse (<2GB restant et pct>85) ; ou pct>85 sans autoextend ; ou pct>85 et can_grow false ; ou pct>95 avec (non autoextend ou no grow ou <2GB) |
| monitoring | pct>90 autoextend+can_grow+>=2GB ; ou SYSTEM/SYSAUX pct>85 ; ou pct>90 sans info remaining/can_grow |
| attention | 80 < pct <= 90 |
| normal | sinon ; TEMP toujours normal (ignoré) |

| Base pénalité | critical 0.8 | monitoring 0.27 | attention 0.1 | normal 0 |
|---|---:|---:|---:|---:|

| type_factor | SYSTEM/SYSAUX 3.0 | UNDO* 1.5 | autre 1.0 |
|---|---:|---:|---:|

**Entrées** : `tablespaces[].{name,used_pct,size_mb,autoextensible,space_remaining_mb,can_grow}`.  
**Sources SQL** : DBA_DATA_FILES/DBA_FREE_SPACE/DBA_TABLESPACES, V$TEMP_SPACE_HEADER (TEMP exclu). **[CODE collector capacity]**  
**Détails** : par TS `{name,used_pct,size_gb,class,penalty}`.

## 4. Sauvegardes — poids 20

**Barème 100 pts** (maquette11 view13) : RTO(30)+ARCHIVELOG(10)+RPO(20)+FRA Config(10)+AUTOBACKUP(10)+FRA Espace(20). **[CODE]**

| Composant | Règle |
|---|---|
| RTO (30) | last_complete: <=1j→30, <=3j→22, <=4.5j→11, sinon/absent→0 |
| ARCHIVELOG (10) | ARCHIVELOG→10, sinon→0 |
| RPO (20) | NOARCHIVELOG→20 (neutralisé) ; sinon last_archive: <24h→20, <=72h→15, <=168h→10, absent/>168h→0 |
| FRA Config (10) | FRA name ou has_dest→10, sinon→0 |
| AUTOBACKUP (10) | autobackup_on→10 sinon→0 |
| FRA Espace (20) | FRA configurée (name+limit_mb>0): used<70→20, <=80→17, <=90→10, >90→3 ; non configurée→13 (neutre) |

**Capping verdict** : `score < 40 → verdict_capped_attention=true, reason="rpo_archivelog_critical"`.  
**Entrées** : `log_mode,last_complete,last_archive,fra{...},has_dest,autobackup_on`.  
**Sources** : V$DATABASE, V$RMAN_BACKUP_JOB_DETAILS/V$BACKUP_SET, V$RECOVERY_AREA_USAGE, V$RMAN_CONFIGURATION. **[CODE]**

## 5. Sécurité — poids 10

**Barème 100 pts** (maquette13 view13) : Comptes(30)+Audit(25)+MDP(25)+Pouvoir(20). **[CODE]**

- **Comptes (30)** : 30 − defpwd×15 ; si open_count>0 : ratio inactifs/open >50%→−10, >30%→−5 ; plancher 0.
- **Audit (25)** : UNIFIED/DB_EXTENDED/OS_EXTENDED/TRUE→25 ; DB/OS→15 ; sinon→0 ; si audit actif et SYS non audité →−5.
- **MDP (25)** : 25 − (verify NULL?10:0) − (PASSWORD_LIFE_TIME UNLIMITED?8:0) − (FAILED_LOGIN_ATTEMPTS UNLIMITED?7:0).
- **Pouvoir (20)** : elevated <=2→20,3-5→15,6-10→10,11-20→5,>20→0 ; public_dangerous_grants>0 → −5.

**Entrées** : `users[], summary{defpwd_count,inactive_open_count,audit_trail,audit_sysops,verify_function,password_life_time,failed_login_attempts,elevated_count,public_dangerous_grants}`.  
**Sources** : DBA_USERS, DBA_PROFILES, DBA_ROLE_PRIVS/DBA_SYS_PRIVS, DBA_STMT_AUDIT_OPTS/UNIFIED_AUDIT_TRAIL config, DBA_USERS_WITH_DEFPWD.

## 6. Journalisation (Logging) — poids 10

**Barème 100 pts** (maquette05 view13) : UNDO(40)+ARCHIVELOG(35)+REDO(25). **[CODE]**

- **UNDO (40, mesuré si retention+used_pct présents)** : base par used_pct <70→40,<80→35,<90→25,sinon→10 ; autoextend false et used>70→−5 ; retention <15min→−10, <30min→−5.
- **ARCHIVELOG (35)** : NOARCHIVELOG→0 ; FRA name+limit_gb>0→35 ; has valid dest→30 ; sinon→20 ; puis dest used_pct >90→−15, >80→−10.
- **REDO (25)** : <3 groupes→−10 ; tout groupe members<2→−5 ; tailles hétérogènes→−3 ; switches/heure>4→−10.

**Mesure partielle** : UNDO peut être `measured=false` ; si rien mesuré → unavailable.  
**Entrées** : `database, redo[], undo{}, fra{}, archive_destinations[], switches_24h`.  
**Sources** : V$DATABASE, V$LOG/V$LOGFILE, V$ARCHIVED_LOG, V$UNDOSTAT/DBA_TABLESPACES, V$RECOVERY_AREA_USAGE.

## 7. Objets — poids 8

**Barème 100 pts** (maquette10 view13) : Tables(30)+Index(30)+Invalides(25)+Stats(15). **[CODE]**

- **Tables (30)** : si total>0, no_stats_pct >70→−15,>50→−10,>30→−5.
- **Index (30)** : 30 − unusable×10 − invalid×5 (plancher 0), mesuré si indexes_status présent.
- **Invalides (25)** : 0→25, <=5→20, <=10→15, <=20→10, <=50→5, >50→0 (len(invalid_objects)).
- **Stats (15)** : obsolete_pct >70→0,>50→5,>30→10,>10→12,sinon 15.

**Entrées** : `invalid_objects[], tables_stats{total,no_stats}, indexes_status{unusable,invalid}, stats_obsolete{total,obsolete}`.  
**Sources** : DBA_OBJECTS, DBA_INDEXES, DBA_TABLES/DBA_TAB_STATISTICS.

## 8. Verrous (Locks) — poids 5

**Barème 100 pts** (maquette07 view13) : Bloquants(40)+Sessions attente(30)+Deadlocks(30). **[CODE]**

- **Bloquants (40)** : 0→40,<=2→30,<=5→20,<=10→10,>10→0.
- **Sessions attente (30)** : si lock_waits list mesurée : <=5→30,<=10→25,<=20→15,>20→5.
- **Deadlocks (30)** : si deadlocks_total numérique et uptime_s>0 : freq/jour = total/(uptime/86400) ; 0→30,<0.05→25,<0.5→20,<2→10,sinon→0.

**Entrées** : `summary{blocking_locks}, blocked_sessions[], lock_waits[], deadlocks_total, uptime_s`.  
**Sources** : V$LOCK, V$SESSION, V$SYSSTAT ('enqueue deadlocks'), V$INSTANCE.

## 9. Jobs — poids 3

**Barème 100 pts** (maquette08 view13) : Échoués(55)+Planification(45). **[CODE]**

- **Échoués (55)** : broken>0→0 ; failed==0→55 ; sinon pct failed/total <=5%→40,<=10%→25,sinon→15.
- **Planification (45)** : si enabled_jobs présent : enabled==0→0 ; late>=3→15 ; late>=1→30 ; scheduled>0→45 ; sinon→20.

**Entrées** : `summary{failed_jobs,broken_jobs,total_jobs,enabled_jobs,scheduled_jobs,late_jobs}`.  
**Sources** : DBA_SCHEDULER_JOBS, DBA_SCHEDULER_JOB_RUN_DETAILS.

## 10. Attentes (Waits) — poids 3

**Barème 100 pts** (maquette06 view13) : Latence I/O(40)+Sessions critiques(30)+Classes(30). **[CODE]**

- **Latence I/O (40)** : io_latency_ms <5→40,<10→30,<20→15,sinon→5 (mesuré si numérique).
- **Sessions critiques (30)** : secondes_in_wait >300 = crit, >60 = warn ; crit==0&warn==0→30 ; crit==0&warn<=2→25 ; crit<=2→10 ; sinon→5.
- **Classes (30)** : si total_time>0, part Concurrency/Configuration/Application <5%→30,<15%→20,<30%→15,sinon→5.

**Entrées** : `wait_classes[], io_latency_ms, current_waits[]`.  
**Sources** : V$SYSTEM_WAIT_CLASS, V$SYSTEM_EVENT, V$SESSION_WAIT/V$SESSION.

## 11. Fichiers (Storage) — poids 3

**Barème 100 pts** : pénalités simples. **[CODE]**

- Groupe redo avec members<2 → −15.
- Aucun controlfile → −10.
- `score = 100 - penalty`.

**Entrées** : `redo_logs[].members, controlfiles[]`.  
**Sources** : V$LOGFILE/V$LOG, V$CONTROLFILE.

## 12. Processus (Sessions) — poids 1

**Barème 100 pts** (modal « Comprendre le Score des Processus ») : Essentiels(40)+Slots(30)+Mémoire PGA(30). **[CODE]**

- **Essentiels (40)** : PMON,SMON,LGWR,DBW0,CKPT présents 5/5→40,4/5→30,3/5→20,<3→0 (mesuré si background_processes list).
- **Slots (30)** : (background+total_sessions)/max_processes pct <=70→30,<=80→20,<=90→10,sinon→0.
- **Mémoire PGA (30)** : used/target <100%→30,<120%→25,<150%→15,>=150%→15 (ou 5 si near hard limit >=50% de pga_aggregate_limit).

**Entrées** : `summary{max_processes,total_sessions,pga_aggregate_target,pga_aggregate_limit,blocked_sessions}, background_processes[]`.  
**Sources** : V$PROCESS, V$SESSION, V$PGASTAT, V$PARAMETER (processes).

## 13. Alertes — poids 10

**Barème 100 − pénalités** (maquette12 view13, fenêtre 24h). **[CODE]**

- **Critiques (max 60)** : message_level<=1 groupé en épisodes (même code, écart <60min) ; 15×facteur ancienneté ( <24h→1, <=72h→0.5, sinon→0.25), cap 60.
- **Warnings (max 30)** : `min(log(1+N)*7,30)`.
- **Volume (max 20)** : N>10 → `min(log(N/10)*8,20)`.
- **Diversité (max 15)** : codes uniques>10 → `min(log(N/10)*15,15)`.
- **Récence (max 10)** : alertes <1h → `min(N*3,10)`.

**Entrées** : `alerts[].{message_level,message_text,originating_timestamp}`.  
**Sources** : V$DIAG_ALERT_EXT / X$DBGALERTEXT.

## 14. Licences — poids 0 (indice, hors global)

**Indice 100 pts** (maquette14 view13) : Options(35)+Packs(25)+Usage(25)+Couverture(15). **[CODE]**

- **Options (35)** : −5 par option payante TRUE (liste connue: Partitioning, OLAP, Spatial, Advanced Compression, Advanced Security, Label Security, Database Vault, RAC, etc.), plancher 0.
- **Packs (25)** : NONE→25, DIAGNOSTIC ou TUNING seul→8, DIAG+TUNING→0.
- **Usage (25)** : 25 − 3×usages payants, plancher 0.
- **Couverture (15)** : >=7→15,6→10,5→5,<=4→0.

**Entrées** : `features[], options[], summary{management_pack_access,paid_usage_count,coverage_sources}`.  
**Sources** : DBA_FEATURE_USAGE_STATISTICS, V$OPTION/V$PARAMETER (control_management_pack_access).

## 15. Dérivés

- **build_overview_state** : assemble global health + KPI dérivés (`incidentsActive24h` depuis `alerts.summary.critical_count`, `sessionsActives` depuis performance/sessions, etc.), verdict bounding appliqué. **[CODE]**
- **build_performance_state** : projection performance (SGA/PGA/latence/CPU/AAS/wait classes/top SQL/cache) avec `data_available` par section. **[CODE]**

## 16. Evidence & traçabilité (POC)

| Artefact | Chemin | Contenu |
|---|---|---|
| V$SQL dbsnmp (A1) | `.tmp/sessions/.../evidence/vsql_dbsnmp.json` | 200 SQL, module Deynao-Supervision-RO majoritaire |
| Réponses API Deynao (A1) | `.tmp/sessions/.../evidence/api/*.json` | status/extended/dba-overview/global-health/capacity/backups/journalisation/objects/oracle-files/licensing + erreurs session pour certains |
| Trace DBMS_MONITOR (A2) | `.tmp/sessions/.../evidence/trace_dbsnmp_sid54.trc` | 131 lignes, preuve faisabilité A2 via V$DIAG_TRACE_FILE_CONTENTS |

## 17. Limites & prochaines étapes

1. **A2 trace** : 131 lignes seulement (fenêtre courte) — relancer une fenêtre plus longue pendant collecte complète Deynao avec session active pour obtenir SQL corrélés.
2. **Endpoints 400/500** observés sans session Deynao active (status, performance-details, waits/jobs/locks/processes/security, alerts realtime) — recapture avec session active.
3. **Parité** : oradbmon a déjà l'engine `parity.py` ; l'écart restant est la fidélité fine (seuils/cas limites) vs Deynao réel → boucle capture→diff→ajustement.
4. **Sécurité/compliance** : ne jamais exposer secrets/ciphertext ; pas de scripts remédiation Deynao copiés ; AWR/ASH exclus.

