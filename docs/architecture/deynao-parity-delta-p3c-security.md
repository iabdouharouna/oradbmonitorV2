# Deynao Parity Delta — P3c-security

**Date**: 2026-12-01  
**Référence**: Deynao `api_supervision_security-details.json` (`security_breakdown.privileges.public_grants=0`, `pouvoir=20/20`).  
**Méthode**: collecteur oradbmon security live (dbsnmp/FREEPDB1, read-only) → `score_domain`.

## Fix

- `public_dangerous_grants` réduit au sous-ensemble strict observé par preuve Deynao (retire `DBMS_CREDENTIAL` du subset précédent qui pénalisait pouvoir -5).
- Résultat: **security 65/65** (pouvoir 20/20, public_dangerous_grants 0).

## Matrice (après security)

| Vue | Deynao | oradbmon | Δ | Statut |
|---|---:|---:|---:|---|
| capacity | 99 | 99 | 0 | ✅ |
| backups | 33 | 33 | 0 | ✅ |
| performance | 84 | 77 | -7 | ⚠️ timing/volatilité |
| security | 65 | 65 | 0 | ✅ |
| journalisation | 75 | 75 | 0 | ✅ |
| objects | 85 | 85 | 0 | ✅ |
| locks | 100 | 100 | 0 | ✅ |
| jobs | 100 | 100 | 0 | ✅ |
| waits | 100 | 100 | 0 | ✅ |
| files | 85 | 85 | 0 | ✅ |
| processes | 100 | 100 | 0 | ✅ |
| alerts | 92 | 97 | +5 | ⚠️ modèle aligné, heuristique score |
| licensing | 42 | 42 | 0 | ✅ |

**Score: 11/13 exacts**.

## Commit

- `ce99459` `fix(parity): align security public dangerous grants with Deynao evidence`

## Tests

- `PYTHONPATH=backend .venv/bin/python -m pytest backend/tests/test_monitoring_parity.py -q` → **54 passed, 1 warning**.

## Limites

- Subset `public_dangerous_grants` calibré sur preuve P1; affiner seulement avec captures Deynao supplémentaires.
- Performance/alerts résiduels = timing/heuristique, pas mapping collector fondamental.
