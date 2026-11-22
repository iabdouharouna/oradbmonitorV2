# Backend (oradbmon)

Backend API de l’application oradbmon (FastAPI + Pydantic v2).

## Rôle prévu
- Authentification JWT et gestion des utilisateurs
- Gestion de l’inventaire des connexions Oracle (multi-cibles, IP/PORT/SERVICE_NAME)
- Test de connexion Oracle via `python-oracledb` (mode **thin**, sans Oracle Client)
- Chiffrement des credentials Oracle (Fernet)
- Persistance applicative via DuckDB
- APIs pour supervision MVP (inventaire), historique des alertes, analyse `alert.log` à la demande, paramètres, documentation (selon conception)
- Intégration du build frontend (serving SPA) et préparation au packaging Linux

## État actuel
Scaffolding initial (Lot 1). L’implémentation des modules sera réalisée aux lots suivants.

## Conventions
- Python 3.11+
- Configuration par variables d’environnement (voir `.env.example`)
- Aucun secret hardcodé ou loggé
- Respect des standards projet (`code-quality`, `security-patterns`, `test-coverage`, `api-design`)
