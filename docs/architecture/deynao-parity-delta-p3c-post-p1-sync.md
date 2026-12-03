# Deynao Parity Delta — Post-P1 sync attempt (blocked by license)

**Date**: 2026-12-03  
**Objectif**: recapture live 13/13 post-P1 (`feat(parity): expose performance bareme details and harden alerts aggregation`, `9d73994`).

## Tentative de recapture

- Auth Deynao admin OK (`/api/auth/login`).
- `GET /api/supervision/global-health?session_id=conn_1793615877904&lang=fr` a renvoyé:
  - `status=error`, `error_type=license_not_operational`, `license_state=expired`, `expires=2026-12-02`, `days_remaining=-1`.
- Les endpoints supervision Deynao ne sont pas exploitables pour une comparaison de parité dans cet état.

## Collecte oradbmon post-P1 (même fenêtre, cible read-only dbsnmp/FREEPDB1)

Evidence gitignored: `.tmp/sessions/2026-12-01-deynao-backend-parity/evidence/sync_post_p1_2026-12-02/oradbmon_scores.json` (2026-12-03T11:26:56Z).

| Vue | oradbmon post-P1 | Deynao live | Δ |
|---|---:|---:|---:|
| capacity | 99 | N/A (license) | N/A |
| backups | 33 | N/A | N/A |
| performance | 89 | N/A | N/A |
| security | 65 | N/A | N/A |
| journalisation | 75 | N/A | N/A |
| objects | 85 | N/A | N/A |
| locks | 100 | N/A | N/A |
| jobs | 100 | N/A | N/A |
| waits | 100 | N/A | N/A |
| files | 85 | N/A | N/A |
| processes | 100 | N/A | N/A |
| alerts | 100 | N/A | N/A |
| licensing | 42 | N/A | N/A |

## Statut

- **13/13 live non revalidable** post-P1 à cause de la licence Deynao expirée.
- Régression non détectée par tests: `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` => 58 passed, 1 warning.
- Pour clôturer: renouveler/réactiver la licence Deynao, puis relancer recapture auth synchronisée (global-health/performance-details/alerts/realtime) + collecte oradbmon même fenêtre.

## Garde-fous

Read-only, pas AWR/ASH, pas secrets/ciphertext commités, `install.sh` inchangé. Evidence brute gitignored.
