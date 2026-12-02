# Deynao Parity Delta — P2 (end-to-end collectors)

**Date**: 2026-12-01  
**Référence Deynao**: ` .tmp/sessions/2026-12-01-deynao-backend-parity/evidence/api_active/api_supervision_global-health.json` + payloads détail (session active `conn_1793615877904`, read-only).  
**Référence oradbmon**: exécution live des collecteurs `backend/app/services/oracle/collectors/*` via `CollectorContext` (FREEPDB1 `127.0.0.1:1521`, user `dbsnmp`, timeout 15s), scoring par `backend/app/services/monitoring/parity.py:score_domain`.

## Résultats P2 (live, même DB; instants proches mais non atomiques)

| Vue | Poids | Deynao ref | oradbmon collector→score | Δ | Statut | Notes |
|---|---:|---:|---:|---:|---|---|
| capacity | 20 | 99 | 99 | 0 | ✅ | OK |
| backups | 20 | 33 | 33 | 0 | ✅ corrigé | RPO basé sur fraîcheur backup ARCHIVELOG RMAN (`last_archivelog_backup`), fallback archive log |
| performance | 15 | 84 | 72-81 | -3 à -12 | ⚠️ volatil | dépend timing/charge; barème confirmé P1 sur payload détail Deynao |
| security | 10 | 65 | 60 | -5 | ⚠️ partiel | comptes dormant/never_logged_in alignés; résidu “pouvoir/public grants” (preuve Deynao stricte) |
| journalisation | 10 | 75 | 85 | +10 | ⚠️ | mapping/shape à confirmer |
| objects | 8 | 85 | 95 | +10 | ⚠️ | mapping/shape à confirmer |
| locks | 5 | 100 | 100 | 0 | ✅ | OK |
| jobs | 3 | 100 | 100 | 0 | ✅ corrigé | 0 jobs user / 0 late/scheduled/enabled ⇒ planification 45/45 |
| waits | 3 | 100 | 90 | -10 | ⚠️ | à auditer champ-à-champ |
| files | 3 | 85 | 85 | 0 | ✅ | OK |
| processes | 1 | 100 | 100 | 0 | ✅ | OK |
| alerts | 10 | 92 | 72 | -20 | ⚠️ modèle | Collector brut `V$DIAG_ALERT_EXT` vs Deynao realtime agrégé/health_score; adapter détail Deynao = 92 |
| licensing | 0 | 42 | 30 | -12 | ⚠️ | options/usage features mapping incomplet vs Deynao |

## Corrections appliquées (P2)

- `eaa0582` `fix(parity): align jobs planning score for zero-user-job case`
- `6a21de3` `fix(parity): refine security privilege and audit signal mapping`
- `5f286e3` `fix(parity): support aggregated alert payload fields in scorer`
- `630a3ae` `fix(parity): use RMAN archivelog backup freshness for backup RPO`
- `ad0e92a` `fix(parity): align security account dormancy with Deynao semantics`

## Tests

- `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` → **54 passed, 1 warning**.
- Fixtures redacted: `deynao_performance_details_live_redacted.json`, `deynao_p1_domain_scores_live_redacted.json`.

## Limites / garde-fous

- **P1 prouvé**: payload détail Deynao → `score_domain` = 13/13 match.
- **P2 partiel**: collecteur oradbmon → `score_domain` match exact sur 6/13 vues dans ce run; écarts restants = mapping/model/timing, pas d’overfit appliqué sans preuve.
- **Read-only**: A1 V$SQL, A2 DBMS_MONITOR ciblée session Deynao; pas d’AWR/ASH; pas de scripts remédiation Deynao copiés.
- **Sécurité**: pas de secrets/credentials commités; hostnames/paths redacted dans fixtures; `install.sh` inchangé.

## Suite recommandée (P3)

1. **Alerts**: décider modèle cible (agrégation collector compatible Deynao realtime vs conserver brut + score détaillé séparé).
2. **Security résiduel**: définir preuve exacte pour `public_dangerous_grants` Deynao avant patch.
3. **Licensing/Waits/Journalisation/Objects**: audit champ-à-champ sur captures détail + patchs prouvés.
4. **Performance**: re-capture même fenêtre (collector + Deynao detail) pour éliminer volatilité.
5. **Rapport global**: intégrer P2 delta dans tableau de pilotage parité.
