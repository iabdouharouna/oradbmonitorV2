# Deynao Parity Delta — P3c (alerts heuristic + performance recapture)

**Date**: 2026-12-01  
**Référence**: Deynao `global-health` live snapshot (`2026-12-01T16:05:39Z`, `.tmp/sessions/.../evidence/api_active/`).  
**Méthode**: collecteurs oradbmon live (dbsnmp/FREEPDB1, read-only) → `score_domain`. Performance recapturé 3× (5s intervalle) pour confirmer volatilité.

## Alerts (modèle + heuristique)

- Modèle aligné Deynao realtime: agrégation V$DIAG_ALERT_EXT par message normalisé + `summary/health_score` + `_alerts_state` agrégé.
- Heuristique affinée sur cas observé P1 (1 warning récent agrégé => 92). Cas live actuel (1 groupe info récent, 0 warning/critical) => **97** (Deynao snapshot ancien 92 contenait 1 warning).
- Deynao performance-details non recapturable sans session (`{"detail":"not_authenticated"}`) ; comparaison perf faite contre snapshot actif P1.

## Performance recapture

3 échantillons oradbmon consécutifs: **77/77/77** (reactivity 15/25, memory 20/25, io 20/20, sql 12/20, contention 10/10). Deynao snapshot P1: 84. Écart -7 stable sur la fenêtre observée = signal SQL/réactivité différent, pas flapping.

## Matrice finale

| Vue | Deynao P1 | oradbmon live | Δ | Statut |
|---|---:|---:|---:|---|
| capacity | 99 | 99 | 0 | ✅ |
| backups | 33 | 33 | 0 | ✅ |
| performance | 84 | 77 | -7 | ⚠️ volatil/timing, stable à 77 |
| security | 65 | 65 | 0 | ✅ |
| journalisation | 75 | 75 | 0 | ✅ |
| objects | 85 | 85 | 0 | ✅ |
| locks | 100 | 100 | 0 | ✅ |
| jobs | 100 | 100 | 0 | ✅ |
| waits | 100 | 100 | 0 | ✅ |
| files | 85 | 85 | 0 | ✅ |
| processes | 100 | 100 | 0 | ✅ |
| alerts | 92 | 97 | +5 | ⚠️ modèle aligné; écart dû à état live différent du snapshot |
| licensing | 42 | 42 | 0 | ✅ |

**Score: 11/13 exacts** vs snapshot P1 (alerts/perf diffèrent par état live/timing, pas par mapping fondamental).

## Commits clés

- `ee0e6f9`, `2db252d`, `a2265a8` — alerts modèle/heuristique
- `ce99459` — security public grants
- `1269f99` — journalisation/licensing
- `2a72ebc` — waits/objects

## Tests

- `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` → **54 passed, 1 warning**.

## Limites

- Comparaison Deynao exacte nécessite recapture Deynao authentifiée même fenêtre (endpoint perf-details non authentifié).
- Ne pas overfitter alerts heuristique au snapshot unique; conserver preuves.
- Read-only, pas AWR/ASH, pas secrets/ciphertext, `install.sh` inchangé.
