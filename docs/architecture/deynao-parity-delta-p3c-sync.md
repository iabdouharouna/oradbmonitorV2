# Deynao Parity Delta — P3c sync (alerts + performance)

**Date**: 2026-12-02  
**Référence**: Deynao P1 snapshot `evidence/api_active/*` (2026-12-01T16:05:39Z). Recapture Deynao live non authentifiée (`detail:not_authenticated`) — comparaison synchronisée impossible sans session.

## Ce qui a été fait

1. **Alerts heuristic verrouillée**: fixture redacted `backend/tests/fixtures/deynao_alerts_realtime_live_redacted.json` (score 92, 1 warning, 3 info, 425→4 agrégés) + 2 tests parité.
2. **Performance recapture oradbmon**: 3 échantillons 5s, stable 77/77/77 (`reactivity 15/25, memory 20/25, io 20/20, sql 12/20, contention 10/10`). Evidence locale `.tmp/.../perf_recapture_oradbmon.json` (gitignored).
3. **Matrice live oradbmon vs snapshot P1**: 11/13 exacts. `alerts` +5 (état live différent du snapshot; cas P1 warning reproduit à 92 en test), `performance` -7 (stable, timing/fenêtre).

## Limite de recapture synchronisée

- `GET /api/supervision/global-health`, `/alerts_realtime`, `/performance-details` sur Deynao local retournent `not_authenticated` sans cookie/session.
- Pour clore perf/alerts à 13/13 sans overfit: fournir une capture Deynao authentifiée même fenêtre (headers/cookies redacted hors git) ou exporter les 3 endpoints JSON redacted.

## Tests

- `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` → **56 passed, 1 warning**.
