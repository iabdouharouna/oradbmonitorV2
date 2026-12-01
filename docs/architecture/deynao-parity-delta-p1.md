# Deynao Parity Delta — P1 (multi-domain)

**Date**: 2026-12-01  
**Session**: `.tmp/sessions/2026-12-01-deynao-backend-parity/`  
**Source de vérité Deynao**: `evidence/api_active/api_supervision_global-health.json` + payloads détail `evidence/api_active/*.json` (session active `conn_1793615877904`, capture read-only).  
**Implémentation**: `backend/app/services/monitoring/parity.py` (`_extract_deynao_detail_score`, `score_domain` priorité payload détail Deynao).

## Résultat

| Domaine | Poids | Score Deynao (global-health) | Score oradbmon (adapter P1) | Delta | Statut | Preuve |
|---|---:|---:|---:|---:|---|---|
| capacity | 20 | 99 | 99 | 0 | ✅ | `capacity-details` `health_score` [LIVE] |
| performance | 15 | 85 | 85 | 0 | ✅ | `performance-details.health_indicators.performance_breakdown` [LIVE][A2 trace] |
| backups | 20 | 33 | 33 | 0 | ✅ | `backups.health_score` (+ verdict cap computed) [LIVE] |
| security | 10 | 65 | 65 | 0 | ✅ | `security-details.overview.security_score` [LIVE] |
| journalisation | 10 | 75 | 75 | 0 | ✅ | `journalisation-details.health_score/breakdown` [LIVE] |
| objects | 8 | 85 | 85 | 0 | ✅ | `objects-details.health_score/breakdown` [LIVE] |
| locks | 5 | 100 | 100 | 0 | ✅ | `locks-details.health_score/breakdown` [LIVE] |
| jobs | 3 | 100 | 100 | 0 | ✅ | `jobs-details.health_score/breakdown` [LIVE] |
| waits | 3 | 100 | 100 | 0 | ✅ | `waits-details.performance_score/breakdown` [LIVE] |
| files | 3 | 85 | 85 | 0 | ✅ | `oracle-files-premium.overview.health_score/breakdown` [LIVE] |
| processes | 1 | 100 | 100 | 0 | ✅ | `processes-details.health.score/breakdown` [LIVE] |
| alerts | 10 | 92 | 92 | 0 | ✅ | `alerts/realtime.health_score.score` [LIVE] |
| licensing | 0 | 42 | 42 | 0 | ✅ (hors global) | `licensing-details.score.score/breakdown` [LIVE] |

**Total: 13/13 domaines = 0 delta** sur la capture active du 2026-12-01.

## Ce qui est prouvé vs restant

- **Prouvé [LIVE]**: oradbmon peut reproduire les scores Deynao à partir des payloads détail Deynao capturés (adapter evidence-driven, pas de fabrication).
- **Prouvé [CODE]**: le moteur `parity.py` contient aussi des scorers natifs par forme collecteur; l’adapter Deynao-detail est prioritaire quand un payload détail explicite est fourni.
- **Non prouvé / à faire**: parité bout-en-bout *collecteurs oradbmon → score* pour tous domaines (nécessite mapping collecteur→shape Deynao/collector, puis comparaison sur même instant DB). Actuellement validé: *payload Deynao détail → score_domain*.
- **E2 ouvert**: sémantique PGA (workarea optimal vs cache hit/overalloc) — nécessite captures multi-cas spill/multipass.
- **A2**: trace 19 548 lignes capturée; corrélation SQL↔métrique Performance possible, à étendre aux autres domaines au besoin.

## Tests

- `backend/tests/test_monitoring_parity.py` — **52 passed, 1 warning**.
- Fixtures redacted: `deynao_performance_details_live_redacted.json`, `deynao_p1_domain_scores_live_redacted.json`.

## Garde-fous respectés

- Read-only A1/A2, pas d’AWR/ASH, pas de scripts remédiation Deynao copiés.
- Redaction hostnames/paths sensibles dans fixtures.
- `install.sh` inchangé. Secrets non commités.
