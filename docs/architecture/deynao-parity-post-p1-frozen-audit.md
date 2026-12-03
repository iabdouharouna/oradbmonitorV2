# Deynao Post-P1 Metric Precision Audit (frozen reference)

**Date**: 2026-12-03  
**Contexte**: licence Deynao expirée (`license_not_operational`, 2026-12-02) — recapture live 13/13 impossible. Audit alternatif réalisé avec référence figée authentifiée du 2026-12-02T17:39:48Z.

## Références

- **Frozen Deynao auth sync** (gitignored): `.tmp/sessions/2026-12-01-deynao-backend-parity/evidence/sync_2026-12-02/` (`deynao_global-health.json`, `deynao_performance-details.json`, `deynao_alerts_realtime.json`, `oradbmon_scores.json`).
- **Code post-P1**: `9d73994` (perf barème audit details + alerts ORA-aware/provenance).
- **Fixtures redacted ajoutées**: `backend/tests/fixtures/deynao_performance_details_sync_2026-12-02_redacted.json`, `backend/tests/fixtures/deynao_alerts_realtime_sync_2026-12-02_redacted.json`.

## 1) Non-régression adaptateur/scoring sur payloads figés

| Vue | Score figé Deynao | score_domain post-P1 | Statut |
|---|---:|---:|---|
| performance (detail complet) | 87 | 87 | ✅ exact |
| alerts (realtime complet) | 97 | 97 | ✅ exact |
| autres 11 domaines | scores global-health figés | detail payload figé non capturé dans sync dir | N/A par payload détail; couvert par fixtures/redacted historiques existantes |

## 2) Collecte oradbmon live actuelle vs référence figée

Collecte read-only dbsnmp/FREEPDB1 (2026-12-03). Comparaison **contre référence figée 2026-12-02**, donc dérive temporelle attendue sur domaines volatils.

| Vue | oradbmon live | Deynao figé | Δ | Lecture précision |
|---|---:|---:|---:|---|
| capacity | 99 | 99 | 0 | ✅ stable |
| backups | 33 | 33 | 0 | ✅ stable |
| performance | 89 | 87 | +2 | ⚠️ dérive temporelle attendue (volatil) |
| security | 65 | 65 | 0 | ✅ stable |
| journalisation | 75 | 75 | 0 | ✅ stable |
| objects | 85 | 85 | 0 | ✅ stable |
| locks | 100 | 100 | 0 | ✅ stable |
| jobs | 100 | 100 | 0 | ✅ stable |
| waits | 100 | 100 | 0 | ✅ stable |
| files | 85 | 85 | 0 | ✅ stable |
| processes | 100 | 100 | 0 | ✅ stable |
| alerts | 100 | 97 | +3 | ⚠️ dérive temporelle attendue (fenêtre alertes différente) |
| licensing | 42 | 42 | 0 | ✅ stable |

**11/13 exacts vs figé**, 2/13 volatils (performance/alerts). Aucun écart sur domaines stables.

## 3) Précision métrique observée (post-P1)

### Performance (actuel: 89)
- Réactivité 25/25: AAS 0.0332 (<1xCPU), DB CPU 86.76% mais gated `faible charge (non significatif)` — détail exposé.
- Mémoire 22/25: SGA 95.93% (2/5), PGA hit 100% (10/10), buffer 96.44% (2/2), symptômes 8/8.
- I/O 20/20: latence 0.02ms, wait modulé x1.
- SQL 12/20: hard parse 8.98% (6/12), soft 91.02% (6/8).
- Contention 10/10.
**Auditabilité**: améliorée par P1 (sous-critères label/value/points/max_points/band exposés).

### Alerts (actuel: 100)
- `summary`: total_errors 7, critical 0, warning 0, info 7, aggregated 7/100 raw.
- `health_score`: 100, source `oradbmon_aggregated_realtime`, rule `p3c-evidence-v2`.
- `metadata.aggregation_key_strategy`: `ora_code_or_normalized_message`.
**Précision**: score/provenance exposés; exactitude vs Deynao live non prouvable sans licence, mais non-régression prouvée sur fixtures figées.

## 4) Limites

- Pas de preuve live 13/13 post-P1 possible sans licence Deynao.
- Domaines volatils (perf/alerts) ne peuvent pas être jugés “exacts” par comparaison à snapshot ancien.
- Les 11 domaines sans payload détail dans le sync figé sont validés par score global historique + tests existants, pas par détail champ-à-champ figé.

## 5) Validation

- `python3 -m compileall backend/app` OK.
- `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` => **59 passed, 1 warning**.

## Garde-fous

Read-only, pas AWR/ASH, pas contournement licence, pas secrets/ciphertext commités, `install.sh` inchangé. Evidence brute gitignored; fixtures redacted.
