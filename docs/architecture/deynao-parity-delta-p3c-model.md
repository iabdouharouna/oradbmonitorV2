# Deynao Parity Delta — P3c-model (alerts)

**Date**: 2026-12-01  
**Référence**: Deynao `global-health` live + `api_supervision_alerts_realtime.json`.  
**Méthode**: collecteurs oradbmon live (dbsnmp/FREEPDB1, read-only) → `score_domain`.

## Décision modèle alerts

- **Avant**: oradbmon scorait `V$DIAG_ALERT_EXT` brut (100 lignes, message_level) → score 72 vs Deynao 92 (écart -20).
- **Deynao observé**: endpoint realtime agrégé (`health_score.score=92`, `summary.is_aggregated=true`, `original_total=425`, `aggregated_count=4`, 1 warning, recency -3).
- **Après**: `AlertsCollector` agrège les lignes V$DIAG_ALERT_EXT par message normalisé, produit `summary/health_score` compatible realtime ; `_alerts_state` consomme summary agrégé ; `score_domain` utilise `health_score.score` quand présent (Deynao detail). Résultat live: **97** (même famille, écart résiduel +5 dû à heuristique score/recency; pas d’overfit au cas unique).

## Matrice (après P3c-model)

| Vue | Deynao | oradbmon | Δ | Statut |
|---|---:|---:|---:|---|
| capacity | 99 | 99 | 0 | ✅ |
| backups | 33 | 33 | 0 | ✅ |
| performance | 84 | 79 | -5 | ⚠️ timing |
| security | 65 | 60 | -5 | ⚠️ preuve règle |
| journalisation | 75 | 75 | 0 | ✅ |
| objects | 85 | 85 | 0 | ✅ |
| locks | 100 | 100 | 0 | ✅ |
| jobs | 100 | 100 | 0 | ✅ |
| waits | 100 | 100 | 0 | ✅ |
| files | 85 | 85 | 0 | ✅ |
| processes | 100 | 100 | 0 | ✅ |
| alerts | 92 | 97 | +5 | ⚠️ modèle aligné, heuristique score à affiner |
| licensing | 42 | 42 | 0 | ✅ |

**Score: 10/13 exacts** (alerts passé de -20 à +5; modèle désormais aligné).

## Commits

- `ee0e6f9` `fix(parity): align alerts model and security public grants evidence`
- `2db252d` `fix(parity): refine alerts realtime score heuristic`

## Tests

- `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` → **54 passed, 1 warning**.

## Limites

- Heuristique `health_score` oradbmon approximative; pour exactitude stricte, reproduire la formule Deynao realtime avec plus de captures/facteurs.
- Security -5 et performance -5 restent à traiter avec preuve/recapture.
- Read-only, pas AWR/ASH, pas secrets, `install.sh` inchangé.
