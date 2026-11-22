# Dev & Build Workflow — Conventions et placeholders (Lot 1)

**Projet** : oradbmon (FastAPI + Vue 3/Vite/TS/PrimeVue + DuckDB + python-oracledb thin)  
**Cible runtime/packaging** : Linux, exécutable/runtime autonome (PyInstaller ou équivalent) — sans dépendance Oracle Client

> Ce document définit les conventions initiales et les placeholders de workflow. Les commandes exactes et scripts seront finalisés lors des lots d’implémentation (scaffolding technique backend/frontend, intégration, packaging).

## 1. Prérequis (développement)

### 1.1 Backend
- Python **3.11+**
- Environnement virtuel recommandé (`python -m venv .venv`)
- Gestion des dépendances : `pyproject.toml` (préféré) et/ou `requirements*.txt` selon choix finalisé au Lot 2
- Accès réseau aux cibles Oracle (multi-cibles, IP/PORT/SERVICE_NAME) pour tests d’intégration manuels/environnementaux

### 1.2 Frontend
- Node.js LTS (version à fixer lors du bootstrap Vite, Lot 2/5 frontend)
- Gestionnaire de paquets : npm/pnpm/yarn (à standardiser au Lot 2 ; placeholders fournis)
- Navigateur moderne pour dev/test UI

### 1.3 Système / contraintes
- **Linux** comme cible principale de packaging/exécution
- **`python-oracledb` en mode thin** : aucun Oracle Instant Client requis
- **`install.sh` (racine)** : **ne pas modifier** (voir `install-sh-handling.md`)

## 2. Structure des dossiers (convention)

- `backend/` : application FastAPI, modules métier (auth, utilisateurs, connexions Oracle, alertes, analyse alert.log, paramètres), accès DuckDB, services de chiffrement (Fernet), configuration
- `frontend/` : SPA Vue 3 + Vite + TypeScript + PrimeVue, i18n FR/EN, assets/styles/thème
- `docs/` : documentation projet et planification
- `UI_maquette/` : références visuelles (lecture seule pour l’implémentation)
- `.tmp/` : artefacts de session/tâches locaux (ignorés par git)

## 3. Configuration et variables d’environnement

### 3.1 Principes
- Aucun secret commité ; utiliser `.env` local (ignoré) basé sur `.env.example`.
- Séparer configuration **backend** (API, DB DuckDB, JWT, clé/chiffrement, paramètres SMTP/app) et **frontend** (URL API, flags build) via préfixes/outils adaptés (ex. Pydantic Settings côté backend, `VITE_*` côté frontend).
- Prévoir des valeurs sûres par défaut pour le développement local, et exiger les secrets sensibles en exécution réelle.

### 3.2 Variables (placeholders — à finaliser aux lots 4/6/7/12)
**Backend (exemples attendus)** :
- `APP_ENV`, `APP_DEBUG`
- `API_HOST`, `API_PORT`, `API_BASE_PATH`
- `DATABASE_PATH` (fichier DuckDB)
- `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` (et refresh si retenu)
- `FERNET_KEY` ou stratégie de dérivation/chargement sécurisé (à définir précisément, sans hardcode)
- `CORS_ORIGINS`
- Paramètres SMTP/messagerie et autres réglages applicatifs persistés ou surchargés via env selon conception

**Frontend (exemples attendus)** :
- `VITE_API_BASE_URL`
- `VITE_DEFAULT_LOCALE` (FR)

> Les noms définitifs seront normalisés lors de l’implémentation des modules concernés ; ne pas exposer de secrets côté frontend.

## 4. Workflow de développement (prévu)

### 4.1 Backend (placeholder)
1. Créer/activer un venv Python 3.11+
2. Installer les dépendances (`pip install -e .` ou `pip install -r requirements.txt` selon choix final)
3. Copier `backend/.env.example` vers `backend/.env` et renseigner les valeurs locales
4. Lancer le serveur de dev FastAPI (ex. `uvicorn app.main:app --reload`) depuis `backend/`
5. Vérifier santé API (`/health` ou endpoint équivalent) et documentation OpenAPI (`/docs`) une fois implémentés

### 4.2 Frontend (placeholder)
1. Installer les dépendances Node dans `frontend/`
2. Configurer les variables `VITE_*` si nécessaire
3. Lancer le serveur de dev Vite (`npm run dev` ou équivalent)
4. Développer en s’alignant sur `UI_maquette/` et le thème PrimeVue défini

### 4.3 Intégration locale (placeholder)
- En dev : frontend Vite (HMR) + backend FastAPI séparés, CORS configuré
- En mode intégré/build : frontend compilé (`dist/`) servi par FastAPI (fichiers statiques + fallback SPA pour routing client) — stratégie à implémenter lors des lots d’intégration/packaging

## 5. Qualité, tests et validation (jalons prévus)

- **Standards** : appliquer `code-quality`, `security-patterns`, `test-coverage`, `typescript`, `api-design` selon composant
- **Backend** : tests unitaires/intégration (pytest recommandé), validation schémas Pydantic, vérifications de sécurité (secrets, auth, chiffrement)
- **Frontend** : typage TypeScript strict, lint/format (outil à choisir), tests composants/e2e selon faisabilité MVP
- **Oracle** : tests de connexion/collecte dépendants d’un environnement Oracle disponible ; prévoir mocks/stubs et exécution conditionnée en CI/local
- **`install.sh`** : aucun test/modification requis ; s’assurer qu’il reste inchangé

## 6. Build et packaging (Linux, placeholders)

### 6.1 Build frontend
- Générer les assets de production Vite (`frontend/dist/`)
- Vérifier compatibilité des chemins/assets lorsqu’ils sont servis par le backend

### 6.2 Packaging backend + assets
- Objectif : distribution autonome Linux (PyInstaller ou runtime embarqué équivalent)
- Contraintes à intégrer :
  - embarquer backend Python 3.11+, dépendances, et assets frontend buildés
  - inclure configuration/runtime DuckDB (chemin de données persistant défini au runtime)
  - **pas d’Oracle Instant Client** (python-oracledb thin)
  - gestion sécurisée des secrets/clé Fernet/JWT au déploiement (non embarqués en clair)
- Étapes détaillées (spec PyInstaller, hooks, bundling assets, scripts de lancement) : **Lot 17**

### 6.3 Livrables de packaging attendus (cible)
- Binaire ou bundle exécutable Linux + documentation d’installation/exécution
- Fichiers de configuration/exemples `.env` et guide opérateur
- Notes sur prérequis réseau Oracle (IP/PORT/SERVICE_NAME, comptes dédiés recommandés)

## 7. Points d’attention MVP issus des décisions utilisateur

- **Métriques Oracle, scheduler/collectes auto, rétention** : postponés → prévoir architecture extensible mais ne pas bloquer le MVP sur ces moteurs.
- **Historique des alertes** et **analyse `alert.log`** : livrer les écrans/flux MVP (consultation, analyse à la demande, structures de données/API) sans dépendre d’une collecte planifiée.
- **Paramètres** : persistance/configuration UI prioritaire ; intégrations externes (SMTP réel, etc.) à cadrer explicitement lors de l’implémentation.

## 8. Références ExternalScout (à consulter avant implémentation des lots concernés)

- FastAPI (structure, DI, settings, CORS, static files/SPA fallback, lifecycle)
- Pydantic v2 (BaseModel, Settings, validation)
- `python-oracledb` thin mode (connexions multi-cibles, DSN IP/PORT/SERVICE_NAME, bonnes pratiques)
- DuckDB Python (embedded usage, concurrence, initialisation schéma)
- `cryptography` Fernet (gestion de clé, chiffrement/déchiffrement)
- JWT en FastAPI (auth flows, hashing mots de passe)
- Vue 3 + Vite + TypeScript + PrimeVue + i18n (FR/EN), routing/state
- PyInstaller / packaging Linux pour app web Python + assets frontend
