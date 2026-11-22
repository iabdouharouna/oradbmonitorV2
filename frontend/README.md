# Frontend (oradbmon)

SPA frontend de l’application oradbmon.

## Stack
- Vue 3 (`<script setup lang="ts">`)
- Vite
- TypeScript (strict, `vue-tsc` pour le typecheck)
- PrimeVue 4 (styled mode, preset Aura) + PrimeIcons
- Vue Router 4 (`createWebHistory`)
- Axios (client API centralisé)
- vue-i18n (FR/EN)

## Structure (fondation)
- `src/main.ts` : bootstrap app, plugins (router, i18n, PrimeVue)
- `src/router/` : routes layout/nested + placeholders écrans MVP
- `src/layouts/` : layouts (auth/app shell)
- `src/components/layout/` : shell (sidebar/header) placeholders alignés maquettes
- `src/components/common/` : primitives partagées (placeholders)
- `src/views/` : vues route-level placeholders (login, supervision, alertes, analyse alert.log, doc, paramètres, utilisateurs)
- `src/services/api/` : instance Axios, interceptors placeholders, endpoints typés
- `src/composables/`, `src/stores/` : extensibilité état/logique
- `src/i18n/` : config et locales FR/EN
- `src/styles/` : tokens/base CSS (direction visuelle oradbmon)
- `src/types/` : types partagés

## Configuration API / environnement
Variables publiques Vite uniquement (`VITE_*`, sans secrets) :
- `VITE_API_BASE_URL` : base URL API consommée par le frontend (défaut `/api`)
- `VITE_DEV_API_TARGET` : cible proxy dev pour `/api` (défaut `http://localhost:8000`)

Fichiers fournis : `.env.example`, `.env.development`.

## Dev / Build
Prérequis : Node.js et npm.

```bash
cd frontend
npm install
npm run dev        # serveur Vite (proxy /api -> VITE_DEV_API_TARGET)
npm run typecheck  # vue-tsc -b
npm run build      # vue-tsc -b && vite build (sortie dist/)
npm run preview    # prévisualisation du build
```

Notes :
- Le build génère `frontend/dist/` (`assets/`, `base: '/'`) pour être servi par le backend FastAPI en mode intégré/prod.
- Le routage utilise l’historique HTML5 ; le backend doit prévoir un fallback SPA vers `index.html` pour les routes non-API.
- Proxy dev : `/api` -> `VITE_DEV_API_TARGET` (CORS simplifié en dev).

## Responsive baseline
- Breakpoints ciblés : 375px, 640px, 768px, 1024px, 1440px
- Layout app : sidebar fixe desktop, sidebar drawer + overlay sous 1024px, header sticky, contenu fluide

## État actuel (subtask 05)
Fondation SPA en place (bootstrap, routing, shell/layout placeholders, i18n, client API, config build/dev). Les écrans métier restent des placeholders et seront implémentés dans les lots suivants (auth intégrée, écrans MVP, raffinements thème maquettes).
