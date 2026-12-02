# Deynao Parity Delta — P3a (targeted end-to-end fixes)

**Date**: 2026-12-01  
**Référence**: Deynao `global-health` live + détails actifs (`.tmp/sessions/2026-12-01-deynao-backend-parity/evidence/api_active/`).  
**Méthode**: collecteurs oradbmon live (dbsnmp/FREEPDB1, read-only) → `score_domain`.

## Matrice P3a

| Vue | Deynao | oradbmon | Δ | Statut | Action |
|---|---:|---:|---:|---|---|
| capacity | 99 | 99 | 0 | ✅ | inchangé |
| backups | 33 | 33 | 0 | ✅ | corrigé P2 (RPO ARCHIVELOG RMAN) |
| performance | 84 | 78 | -6 | ⚠️ timing | volatil, recapture même fenêtre recommandée |
| security | 65 | 60 | -5 | ⚠️ résiduel | comptes/dormant alignés; résidu pouvoir/public grants (preuve stricte) |
| journalisation | 75 | 85 | +10 | ⚠️ | archivelog/FRA semantics partiellement alignées; écart résiduel |
| objects | 85 | 85 | 0 | ✅ corrigé | index no-stats pénalisé (total/no_stats) |
| locks | 100 | 100 | 0 | ✅ | inchangé |
| jobs | 100 | 100 | 0 | ✅ corrigé | 0 jobs user => 45/45 planification |
| waits | 100 | 100 | 0 | ✅ corrigé | significance floor problem classes + uptime instance |
| files | 85 | 85 | 0 | ✅ | inchangé |
| processes | 100 | 100 | 0 | ✅ | inchangé |
| alerts | 92 | 72 | -20 | ⚠️ modèle | brut V$DIAG_ALERT_EXT vs Deynao realtime agrégé; adapter détail = 92 |
| licensing | 42 | 30 | -12 | ⚠️ | mapping options/usage features incomplet; expansion risquée revertée |

**Score: 8/13 exacts** (vs 6/13 en P2).

## Commits P3a

- `2a72ebc` `fix(parity): improve waits and objects end-to-end parity`

## Tests

- `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` → **54 passed, 1 warning**.

## Limites

- Pas d’overfit licensing/security sans preuve Deynao explicite.
- Performance/alerts nécessitent décision de modèle ou recapture même fenêtre.
- Read-only, pas AWR/ASH, pas secrets, `install.sh` inchangé.
