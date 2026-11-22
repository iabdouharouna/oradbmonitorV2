# oradbmon — Oracle Database Monitoring Web Application

Application web de supervision/monitoring de bases de données Oracle, alignée visuellement sur les maquettes de référence du dossier `UI_maquette/`.

> **Statut : MVP baseline implémentée et documentée (subtasks 01–18 complétées).** Les fonctionnalités reportées (métriques Oracle, collecte/rétention automatiques, etc.) restent désactivées/hors périmètre par défaut ; voir limitations et décisions ouvertes.

## Stack technique

- **Backend :** Python 3.11+, FastAPI, Pydantic v2
- **Frontend :** SPA Vue 3, Vite, TypeScript, PrimeVue
- **Base applicative :** DuckDB (embarqué)
- **Connexion Oracle :** `python-oracledb` (mode **thin**, sans Oracle Client)
- **Chiffrement :** `cryptography` (Fernet) pour les credentials Oracle stockés
- **Scheduler :** APScheduler (fondation intégrée, **désactivée par défaut** en MVP)
- **Authentification :** JWT (baseline MVP)
- **Packaging :** PyInstaller (runtime autonome Linux, cible MVP `onedir`)

## Périmètre MVP (résumé)

- **Implémenté (baseline) :** socle FastAPI/DuckDB/config/sécurité, auth JWT (login/me/logout), chiffrement Fernet des credentials Oracle, gestion/test/enrôlement de cibles Oracle (`IP/PORT/SERVICE_NAME`, thin mode), collecte/connectivité à la demande et états de supervision placeholders, UI shell/auth + écran Supervision (cartes/tableau, filtres/recherche, popup enrôlement/test, actions à la demande), stratégie de tests/quality gates, intégration build SPA + FastAPI et outillage/spec de packaging.
- **Reporté (MVP) :** métriques Oracle, collecte automatique planifiée/scheduler actif, rétention/cleanup automatique, dashboards/score calculés, vues de supervision détaillées (`*_supervision_view*.htm`) et finalisation complète de certains flux/écrans selon décisions produit (voir checklist).

Références : `docs/planning/mvp-scope-and-open-questions.md`, `docs/planning/ui-maquette-alignment.md`, `UI_maquette/`.

## Structure du dépôt

```text
.
├── UI_maquette/                 # Maquettes HTML de référence (source visuelle/UX)
├── backend/                     # API FastAPI, services, persistance DuckDB, intégration Oracle
│   └── app/                     # api, core, db, jobs, repositories, schemas, services, static, main/server/runtime_paths
├── frontend/                    # SPA Vue 3 + Vite + TypeScript + PrimeVue
├── docs/
│   ├── planning/                # Cadrage, alignement maquettes, scope MVP, workflow dev/build, handling install.sh
│   ├── architecture/            # Auth, chiffrement, DuckDB, Oracle, monitoring, scheduler
│   ├── frontend/                # Notes d’intégration shell/auth/supervision
│   ├── testing/                 # Stratégie de validation et quality gates
│   ├── deployment/              # Packaging et runtime (PyInstaller/Linux)
│   └── runbooks/                # Runbook opérations MVP et checklist release/readiness
├── packaging/                   # PyInstaller spec
├── scripts/                     # Validation, build/package, smoke tests
├── .tmp/                        # Artefacts de session/tâches (non versionnés)
├── install.sh                   # Script existant hors périmètre oradbmon (NE PAS MODIFIER)
└── README.md
```

## Documentation de handoff (à consulter en priorité)

- **Opérations & exécution :** `docs/runbooks/mvp-operations-runbook.md`
- **Readiness, décisions ouvertes, limitations :** `docs/runbooks/release-readiness-checklist.md`
- **Planification / UI :** `docs/planning/ui-maquette-alignment.md`, `docs/planning/mvp-scope-and-open-questions.md`, `docs/planning/dev-and-build-workflow.md`, `docs/planning/install-sh-handling.md`
- **Architecture :** `docs/architecture/auth-and-jwt.md`, `docs/architecture/credential-encryption.md`, `docs/architecture/duckdb-persistence.md`, `docs/architecture/oracle-integration.md`, `docs/architecture/monitoring-api-contract-mvp.md`, `docs/architecture/monitoring-data-model-mvp.md`, `docs/architecture/mvp-collector-coverage.md`, `docs/architecture/scheduler-and-jobs.md`
- **Frontend :** `docs/frontend/ui-shell-alignment.md`, `docs/frontend/auth-integration.md`, `docs/frontend/mvp-screen-implementation.md`
- **Tests / qualité :** `docs/testing/validation-strategy.md`, `docs/testing/quality-gates.md`
- **Packaging / runtime :** `docs/deployment/packaging-and-runtime.md`

## Démarrage rapide (développement)

### Prérequis
- Python **3.11+** (venv recommandé), Node.js LTS + npm
- Accès réseau aux cibles Oracle pour tests réels (optionnel ; tests live env-gated)

### Backend
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e "backend[dev]"
cp backend/.env.example .env  # renseigner les valeurs localement ; ne pas committer de secrets

PYTHONPATH=backend python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# ou: PYTHONPATH=backend python -m app.server
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
- Proxy dev Vite `/api` -> `VITE_DEV_API_TARGET` (défaut `http://localhost:8000`)
- Build intégré servi par FastAPI via `frontend/dist` ou `backend/app/static`

## Validation (quality gates)

```bash
# Déterministe (sans Oracle live)
bash scripts/validate-mvp.sh

# Intégration Oracle live (env-gated, DB locale par défaut selon config tests)
# RUN_ORACLE_INTEGRATION_TESTS=1 ORADBMON_TEST_ORACLE_PASSWORD='<secret>' bash scripts/validate-oracle-integration.sh
```
Voir `docs/testing/quality-gates.md` et `docs/testing/validation-strategy.md` (prérequis, env vars, limites).

## Build intégré et packaging Linux (PyInstaller)

```bash
bash scripts/build-package.sh
bash scripts/smoke-package.sh dist/oradbmon/oradbmon 18080  # après configuration runtime
```
- Spec : `packaging/oradbmon.spec` (sortie `dist/oradbmon/`, MVP `onedir`)
- Configuration runtime/secrets (`JWT_SECRET_KEY`, `FERNET_KEY`), `DATABASE_PATH` persistant/writable, contraintes Oracle thin mode, rollback/troubleshooting : `docs/deployment/packaging-and-runtime.md`

## Sécurité et contraintes (rappel)

- **Aucun secret hardcodé ou loggé** (mots de passe, clés, tokens, credentials Oracle/SMTP, ciphertext).
- Credentials Oracle chiffrés au repos (**Fernet**) et déchiffrés uniquement au point d’usage ; injecter clés/secrets via env/secret store.
- **JWT** : configuration sécurisée (secret/algorithme/expiration), validation stricte des entrées (Pydantic v2), erreurs non sensibles.
- **Scheduler/collecte/retenue automatiques : désactivés par défaut (MVP reporté).**
- **`install.sh` (racine) : NE PAS MODIFIER** (script OpenAgents Control hors périmètre oradbmon). Traçabilité : `docs/planning/install-sh-handling.md`.

## Référence maquettes

Les écrans et comportements UI doivent s’aligner sur `UI_maquette/` (référence visuelle/UX) ; l’implémentation utilise Vue/PrimeVue et reproduit l’intention des maquettes avec des états placeholders lorsque les capacités sont reportées.
