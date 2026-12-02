# Deynao Parity Delta — P3b (evidence-backed fixes)

**Date**: 2026-12-01  
**Référence**: Deynao `global-health` live + détails actifs (`.tmp/sessions/2026-12-01-deynao-backend-parity/evidence/api_active/`).  
**Méthode**: collecteurs oradbmon live (dbsnmp/FREEPDB1, read-only) → `score_domain`.

## Matrice P3b

| Vue | Deynao | oradbmon | Δ | Statut | Preuve/action |
|---|---:|---:|---:|---|---|
| capacity | 99 | 99 | 0 | ✅ | inchangé |
| backups | 33 | 33 | 0 | ✅ | P2 |
| performance | 84 | 79 | -5 | ⚠️ timing | volatil; recapture même fenêtre |
| security | 65 | 60 | -5 | ⚠️ résiduel | `public_dangerous_grants` / définition Deynao exacte à prouver |
| journalisation | 75 | 75 | 0 | ✅ corrigé | Deynao P1: ARCHIVELOG enabled, `recovery_dest=null/dest_size=0` => archivelog 20/35 warning |
| objects | 85 | 85 | 0 | ✅ | P3a |
| locks | 100 | 100 | 0 | ✅ | inchangé |
| jobs | 100 | 100 | 0 | ✅ | P2 |
| waits | 100 | 100 | 0 | ✅ | P3a |
| files | 85 | 85 | 0 | ✅ | inchangé |
| processes | 100 | 100 | 0 | ✅ | inchangé |
| alerts | 92 | 72 | -20 | ⚠️ modèle | V$DIAG_ALERT_EXT brut vs Deynao realtime agrégé; adapter détail = 92 |
| licensing | 42 | 42 | 0 | ✅ corrigé | Deynao evidence: 6 paid options présentes => 5/35; 3 paid features (2 system,1 user) => 22/25; packs 0/25; couverture 15/15 |

**Score: 10/13 exacts**.

## Commits

- `1269f99` `fix(parity): improve journalisation and licensing end-to-end parity`
- `2a72ebc` `fix(parity): improve waits and objects end-to-end parity`

## Tests

- `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` → **54 passed, 1 warning**.

## Résiduels (preuve/decision requise)

- **alerts (-20)**: choisir source/agrégation équivalente Deynao (realtime agrégé) ou garder raw avec annotation.
- **security (-5)**: prouver définition exacte `public_dangerous_grants` Deynao.
- **performance (-5)**: recapture Deynao + oradbmon même fenêtre (volatilité SQL/mémoire).

## Garde-fous

Read-only, pas AWR/ASH, pas scripts remédiation Deynao, pas secrets/ciphertext, `install.sh` inchangé.
