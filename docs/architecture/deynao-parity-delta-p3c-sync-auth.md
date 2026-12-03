# Deynao Parity Delta — P3c sync authentifiée (live, même fenêtre)

**Date (capture)**: 2026-12-02T17:39:48.177911Z (Deynao `global-health` timestamp).  
**Méthode**: Deynao local API authentifiée (session navigateur existante `conn_1793615877904`, auth admin) + collecte oradbmon live (dbsnmp/FREEPDB1, read-only) dans la même fenêtre.

## Evidence (gitignored)

- `.tmp/sessions/2026-12-01-deynao-backend-parity/evidence/sync_2026-12-02/deynao_global-health.json`
- `.tmp/sessions/2026-12-01-deynao-backend-parity/evidence/sync_2026-12-02/deynao_performance-details.json`
- `.tmp/sessions/2026-12-01-deynao-backend-parity/evidence/sync_2026-12-02/deynao_alerts_realtime.json` (endpoint `GET /api/supervision/alerts/realtime?session_id=...`)
- `.tmp/sessions/2026-12-01-deynao-backend-parity/evidence/sync_2026-12-02/oradbmon_scores.json`

Aucun secret/cookie/credential stocké dans les fichiers versionnés ; les cookies temporaires utilisés pour la recapture ont été supprimés après usage.

## Matrice (end-to-end, même fenêtre)

| Vue | Deynao | oradbmon | Δ | Statut |
|---|---:|---:|---:|---|
| capacity | 99 | 99 | 0 | ✅ |
| backups | 33 | 33 | 0 | ✅ |
| performance | 87 | 87 | 0 | ✅ |
| security | 65 | 65 | 0 | ✅ |
| journalisation | 75 | 75 | 0 | ✅ |
| objects | 85 | 85 | 0 | ✅ |
| locks | 100 | 100 | 0 | ✅ |
| jobs | 100 | 100 | 0 | ✅ |
| waits | 100 | 100 | 0 | ✅ |
| files | 85 | 85 | 0 | ✅ |
| processes | 100 | 100 | 0 | ✅ |
| alerts | 97 | 97 | 0 | ✅ |
| licensing | 42 | 42 | 0 | ✅ |

**Résultat: 13/13 exacts.**

## Notes

- La recapture non authentifiée précédente retournait `not_authenticated`; cette sync utilise une authentification Deynao valide (admin) dans la même fenêtre que la collecte oradbmon.
- Performance résiduel observé plus tôt (-10) était dû à la timing/fenêtre (Deynao avait `reactivity 25/25` à ce moment, oradbmon a matché à 87/87).
- Tests de non-régression: `backend/tests/test_monitoring_parity.py` (incluant fixtures/heuristiques alerts).
- Garde-fous: read-only, pas AWR/ASH, pas scripts remédiation Deynao copiés, pas secrets/ciphertext commités, `install.sh` inchangé.


## P1 metric precision follow-up (2026-12-02)

- **Performance**: `score_domain('performance')` and `build_performance_state()` now expose additive barème audit details (`criteria[*].details` / breakdown `details` with sub-criteria `label/value/points/max_points/band`, and Deynao detail metrics when present). Score computation unchanged.
- **Alerts**: aggregation hardened with ORA-code-aware key (`ORA-#####` preferred, fallback normalized message), additive provenance (`health_score.rule_version`, `metadata.aggregation_key_strategy`, `metadata.score_rule_version`). Locked P1 case remains 92; Deynao detail score still takes precedence when payload provides `health_score.score`.
- **Validation**: `python3 -m compileall backend/app` OK; `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` => 58 passed, 1 warning.
- **Safety**: read-only, no AWR/ASH, no secrets/ciphertext committed, `install.sh` unchanged.
