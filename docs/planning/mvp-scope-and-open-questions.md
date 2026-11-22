# MVP Scope, Assumptions & Open Questions — oradbmon

**Date de décision utilisateur** : 2026-11-20  
**Référence** : `.tmp/sessions/2026-11-20-oradbmon-oracle-monitoring/context.md`, `docs/planning/ui-maquette-alignment.md`

## 1. Décisions confirmées (utilisateur)

### 1.1 Écrans MVP prioritaires (maquettes `UI_maquette/`)
1. `00_login_view.htm` — écran de connexion
2. `00_home_view.htm` — accueil après connexion (page **Supervision**), vue cartes par défaut (inventaire des BDD enregistrées)
3. `00_home_view2.htm` — popup **Nouvelle connexion** (enrôlement BDD)
4. `00_home_view3.htm` — vue tableau des BDD enrôlées (Supervision)
5. `01_home_view.htm` — **Historique des alertes** (alertes déclenchées : seuil franchi, erreurs `alert.log`, …)
6. `02_home_view.htm` — **Alert Oracle** (analyse du contenu `alert.log`, extraction des traces d’alerte)
7. `03_home_view.htm` — **Documentation**
8. `04_home_view.htm` — **Paramètres** (messagerie, …)
9. `05_home_view.htm` — **Utilisateurs** (ajout, suppression, désactivation, gestion des comptes)
10. `05_home_view2.htm` — popup création d’un nouvel utilisateur
11. `06_home_view.htm` — changement de langue (FR/EN)
12. `07_home_view.htm` — menu utilisateur connecté (déconnexion, changement de mot de passe, accès profil)
13. `07_home_view2.htm` — popup changement de mot de passe

### 1.2 Authentification / utilisateurs
- **Tout** : login/logout, gestion complète des utilisateurs selon écrans MVP, changement de mot de passe, menu/profil utilisateur, i18n associée aux écrans prévus.

### 1.3 Oracle / collecte
- **Métriques Oracle** : **postponées** (écrans MVP n’en ont pas besoin à ce stade).
- **Topologie** : **multi-cibles**.
- **Connexion** : paramètres **IP / PORT / SERVICE_NAME**.
- **Driver/runtime Oracle** : **lib Python sans dépendance Oracle Client** (`python-oracledb` en mode **thin**) — contrainte Linux.

### 1.4 Scheduler / rétention
- **Scheduler (APScheduler), collectes planifiées et rétention** : **postponés** pour l’instant.

### 1.5 Packaging / plateforme
- **Cible** : **Linux**.
- Packaging prévu (stack demandée) : **PyInstaller ou runtime autonome embarqué** (à implémenter en phases dédiées, Lot 5 du plan).

### 1.6 Fichiers existants du dépôt
- **`install.sh`** : **à ne pas toucher** (voir `docs/planning/install-sh-handling.md`).

---

## 2. Périmètre MVP (fonctionnel)

### 2.1 Inclus (MVP)
- **Shell applicatif** aligné maquettes : sidebar, navigation, header, états actifs, version/statut (données réelles ou simulées de façon maîtrisée selon disponibilité backend).
- **Authentification JWT** et protection des routes/API selon besoins des écrans.
- **Gestion utilisateurs complète (UI + API + persistance DuckDB)** : création, liste, modification d’état/rôle/actions prévues par maquettes (activation/désactivation, suppression, réinitialisation selon flux défini), respect des contraintes (ex. pas d’auto-suppression/auto-dégradation critique de son propre compte si applicable).
- **Compte courant** : menu utilisateur, déconnexion, changement de mot de passe (popup), accès profil si requis par maquette/flux.
- **i18n FR/EN** sur les écrans MVP et éléments de shell concernés.
- **Supervision / Inventaire BDD (sans métriques de performance)** :
  - Vue cartes et vue tableau
  - Enrôlement multi-cibles (IP/PORT/SERVICE_NAME, utilisateur Oracle, mot de passe, env, options maquette)
  - Stockage DuckDB des connexions/config
  - **Chiffrement Fernet** des credentials Oracle stockés (gestion de clé conforme aux bonnes pratiques, sans hardcode/log)
  - Test de connexion Oracle via `python-oracledb` **thin**
  - États UI cohérents sans collecte/scheduler (ex. supervision « à la demande », collecte/score placeholders ou champs non renseignés selon contrat retenu)
- **Historique des alertes** : écran, modèle/API et consultation/filtrage/états selon maquette, **sans moteur automatique de seuils ni collecte planifiée** (alimentation manuelle et/ou endpoints prévus).
- **Alertes Oracle / analyse `alert.log`** : écran et service d’analyse **à la demande** (extraction/affichage des traces d’alerte) selon maquette, sans collecte planifiée.
- **Documentation** : page MVP alignée maquette (contenu statique/structuré ou servi par app).
- **Paramètres** : UI + persistance des paramètres prévus (notamment messagerie/SMTP et sections visibles) ; actions dépendant d’infra externe (envoi mail réel, licence/santé temps réel complète) peuvent être **partielles/stubbées** si non spécifiées, tout en restant cohérentes.
- **Fondations techniques** : FastAPI/Pydantic v2, DuckDB, sécurité de base, structure prête pour intégration frontend-backend et packaging Linux ultérieur.

### 2.2 Reporté / hors MVP (phases ultérieures)
- Métriques de performance Oracle et vues de supervision détaillées (`*_supervision_view*.htm`) dépendant de ces métriques.
- Collectes automatiques périodiques, **APScheduler** en fonctionnement de production, orchestration de jobs, intervalles par domaine.
- Politiques de rétention/nettoyage avancées, historiques métriques long terme, analytics/tendances.
- Alerting automatique basé seuils avec génération continue (au-delà des structures/flux MVP définis).
- Dashboards live complets dépendant de télémétrie temps réel/collectée.
- Durcissement déploiement avancé (rotation clés automatisée, RBAC fin au-delà des rôles MVP, audit/export étendu, multi-instances/haute charge).

---

## 3. Hypothèses de planification (à valider implicitement pendant l’exécution)

1. **Source de vérité visuelle** : `UI_maquette/` prime pour layout/composants/flux MVP ; adaptations techniques nécessaires pour Vue/PrimeVue et API réelle.
2. **Rôles utilisateurs** : présence d’au moins Administrateur/Opérateur/Lecteur (observés dans maquettes) ; matrice de permissions détaillée à fixer lors de l’implémentation auth/utilisateurs.
3. **Bootstrap initial** : création d’un compte administrateur initial (seed/setup) requise pour premier accès en environnement vierge — méthode exacte à définir (script/env/premier lancement).
4. **Alimentation alertes (MVP)** : sans scheduler/seuils auto, les alertes « supervision » peuvent être créées/importées via API ou mécanismes manuels de démonstration/test ; l’UI doit supporter les états vides et peuplés.
5. **Analyse `alert.log`** : upload de fichier (et/ou contenu fourni) traité à la demande ; persistance des résultats optionnelle en MVP mais recommandée pour consultation (à trancher en conception API).
6. **Paramètres messagerie** : configuration stockée en DuckDB (secrets/champs sensibles protégés selon nature) ; envoi de mails de test/réel dépend de l’accessibilité SMTP cible.
7. **Profil utilisateur** : si aucune vue profil dédiée distincte n’est fournie, le MVP couvre au minimum menu utilisateur + changement de mot de passe + déconnexion (et affichage infos compte si intégré au menu/page existante).
8. **Données d’état système (Paramètres > Santé/Journal)** : peuvent être initialement partielles/calculées localement selon composants effectivement implémentés au MVP.

---

## 4. Questions ouvertes (à trancher avant ou pendant les lots concernés)

> Les choix majeurs MVP ont été fournis ; restent des détails d’implémentation/fonctionnels à préciser au fil de l’eau.

1. **Profil détaillé** : faut-il une page/écran profil dédié en plus du menu + changement de mot de passe (non isolé comme fichier maquette explicite) ?
2. **Rôles & permissions** : quelles actions sont autorisées pour Opérateur et Lecteur sur Supervision, Alertes, Analyse `alert.log`, Paramètres et Utilisateurs ?
3. **Bootstrap admin** : identifiants par défaut via env/config, commande CLI, ou assistant premier démarrage ?
4. **Historique des alertes (modèle)** : champs obligatoires, types/catégories, sévérités, statut (active/résolue), source (manuelle/supervision/alert.log), et API d’ingestion manuelle MVP.
5. **Analyse `alert.log`** : entrées supportées (upload fichier uniquement ? collage texte ?), limite taille, format de résultats (événements ORA-, timeline, résumé), et conservation historique.
6. **Paramètres / Messagerie** : doit-on implémenter l’envoi SMTP réel en MVP (si serveur disponible) ou fournir un mode simulation/stub configurable ?
7. **Popup enrôlement BDD** : action finale attendue (« Se connecter » / « Enregistrer » / test préalable requis ?) et comportement après succès sans dashboard métriques live.
8. **États Supervision sans collecte** : valeurs affichées pour Collecte/Score/état auto (ex. « — », « À la demande », « Non configuré ») pour rester fidèles à la maquette et honnêtes fonctionnellement.

---

## 5. Contraintes de sécurité et conformité (rappel)

- Ne jamais hardcoder ni logger de secrets (mots de passe, clés, tokens, credentials Oracle/SMTP).
- Credentials Oracle stockés **chiffrés (Fernet)** ; définir et documenter la gestion de clé (source, stockage, permissions, rotation future).
- JWT : secret/paramètres issus de configuration sécurisée ; expiration/validation appropriées.
- Validation stricte des entrées (Pydantic v2, sanitisation côté API), gestion d’erreurs sans fuite d’informations sensibles.
- Cible Linux, `python-oracledb` **thin** (sans Oracle Instant Client).
- `install.sh` **inchangé**.
