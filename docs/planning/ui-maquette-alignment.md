# UI Maquette Alignment — Inventaire, MVP et repères visuels

**Session**: `.tmp/sessions/2026-11-20-oradbmon-oracle-monitoring/context.md`  
**Référence visuelle/UX principale**: `UI_maquette/` (HTML statiques exportés de maquettes)  
**Périmètre MVP confirmé par l’utilisateur**: vues listées en section 2 (décision du 2026-11-20)

> Remarque : les maquettes contiennent des styles inline/Tailwind-like compilés et du balisage riche. L’implémentation cible (Vue 3 + PrimeVue + styles dédiés) devra reproduire **l’intention visuelle, la hiérarchie, les composants et les interactions** plutôt que copier le HTML/CSS généré tel quel.

---

## 1. Inventaire des maquettes (`UI_maquette/`)

### 1.1 Vues « home / modules applicatifs » (MVP ciblé sur cette famille)

| Fichier | Rôle principal observé / confirmé | Groupe de flux |
|---|---|---|
| `00_login_view.htm` | Connexion (identifiant, mot de passe, affichage/masquage, bascule langue FR/EN, branding oradbmon) | Authentification |
| `00_home_view.htm` | Accueil après connexion — **Supervision / Parc de bases**, vue **cartes** par défaut, filtres/recherche, actions principales | Supervision (inventaire BDD) |
| `00_home_view2.htm` | Popup **« Nouvelle Connexion »** (enrôlement BDD) depuis Supervision | Supervision (inventaire BDD) |
| `00_home_view3.htm` | Supervision — vue **tableau** des BDD enrôlées | Supervision (inventaire BDD) |
| `01_home_view.htm` | **Historique des alertes** (alertes levées par la supervision ; distinct du journal Oracle `alert.log`) | Alerting / suivi |
| `02_home_view.htm` | **Alertes Oracle** — analyse de fichiers `alert.log` (landing/import/analyse) | Analyse `alert.log` |
| `03_home_view.htm` | **Documentation** (guides, situations courantes, domaines/onglets d’aide) | Aide / documentation |
| `04_home_view.htm` | **Paramètres** (messagerie SMTP, licence, santé oradbmon, journal des envois, etc.) | Administration système |
| `05_home_view.htm` | **Utilisateurs** (liste/gestion des comptes) | Administration utilisateurs |
| `05_home_view2.htm` | Popup **« Nouvel utilisateur »** | Administration utilisateurs |
| `06_home_view.htm` | **Changement de langue** (FR/EN) — élément de navigation/système (dropdown) | Préférences / i18n |
| `07_home_view.htm` | **Menu utilisateur connecté** (déconnexion, changement de mot de passe, accès profil/détails) | Compte utilisateur |
| `07_home_view2.htm` | Popup **« Changer mon mot de passe »** | Compte utilisateur |

### 1.2 Vues « supervision détaillée » (nombreuses variantes, hors MVP immédiat)

Inventaire complet observé (non exhaustivement analysé écran par écran à ce stade, à cartographier par domaine lors des phases ultérieures) :
- `01_supervision_view*.htm` (ex. 01_supervision_view.htm, _view2…_view5)
- `02_supervision_view*.htm` (ex. _view.htm, _view2…_view5, _view11…_view16)
- `03_supervision_view*.htm` (ex. _view.htm, _view2…_view5, _view11)
- `04_supervision_view*.htm` (_view.htm, _view2…_view4)
- `05_supervision_view*.htm` (_view.htm, _view2…_view5)
- `06_supervision_view*.htm` (_view.htm, _view2…_view5)
- `07_supervision_view*.htm` (_view.htm, _view2…_view5)
- `08_supervision_view*.htm` (_view.htm, _view2…_view5)
- `09_supervision_view*.htm` (_view.htm, _view2…_view4, _view11…_view13)
- `10_supervision_view*.htm` (_view.htm, _view2…_view8)
- `11_supervision_view*.htm` (_view.htm, _view2…_view6)
- `12_supervision_view*.htm` (_view.htm, _view2…_view5)
- `13_supervision_view*.htm` (_view.htm, _view2…_view5)
- `14_supervision_view*.htm` (_view.htm, _view2…_view5)
- `15_supervision_view*.htm` (_view.htm, _view2…_view3)

**Constat** : volume important de variantes de vues de supervision détaillée (domaines/onglets/états). Elles constituent la référence pour les phases post-MVP (métriques, diagnostics, drill-down) et devront être priorisées/mappées précisément avant implémentation de ces écrans.

---

## 2. Cartographie MVP (confirmée) et implications UI

| # | Maquette | Écran / fonctionnalité MVP | Éléments UI clés à reproduire |
|---|---|---|---|
| 1 | `00_login_view.htm` | Connexion | Branding/logo oradbmon, titre/sous-titre, formulaire (identifiant, mot de passe + toggle visibilité), bouton « Se connecter », sélecteur langue FR/EN, mise en page centrée sur fond dégradé clair/orange, états désactivé/erreur (à prévoir). |
| 2 | `00_home_view.htm` | Supervision — vue cartes (défaut) | Shell applicatif (sidebar + main), en-tête page « Parc de bases », bouton « Nouvelle connexion », barre de synthèse/filtres (Parc, surveillées auto, etc.), recherche, filtres env (Tous/PROD/TEST/DEV), filtres supervision, toggle Cartes/Tableau, actions refresh/export selon contexte, cartes BDD avec métadonnées (nom, env, hôte:port, service, utilisateur, état supervision, dernière utilisation), actions carte (ex. tableau de bord en direct, menu actions), footer/légende. |
| 3 | `00_home_view2.htm` | Popup enrôlement BDD | Modale « Nouvelle Connexion », champs : nom connexion, serveur/IP, port (défaut 1521), service, utilisateur, option SYSDBA, aide « compte de supervision dédié », environnement (dev/test/prod), mot de passe (toggle), option « conserver dans le parc », actions **Tester la connexion / Annuler / Se connecter|Enregistrer selon état**, feedback validation/erreurs. |
| 4 | `00_home_view3.htm` | Supervision — vue tableau | Même contexte Supervision avec tableau (colonnes type Nom, Env, Serveur, Service, Utilisateur, Supervision, Collecte, Score, Actions), tri/états visuels, pagination/taille de page (selon maquette), export, cohérence filtres/recherche avec vue cartes. |
| 5 | `01_home_view.htm` | Historique des alertes | Titre « Historique des alertes », sous-titre (alertes supervision vs `alert.log`), filtres statut (Toutes/Actives/Résolues), recherche, filtre base, pagination/par page, sévérité, période, export, actualiser, compteurs/résumé, états vide/chargement/erreur, liste/tableau des alertes. **MVP sans moteur de seuils/collecte auto** : UI+API+modèle prêts, alimentation manuelle ou via endpoints prévus. |
| 6 | `02_home_view.htm` | Analyse `alert.log` (Alertes Oracle) | Page d’accueil/outil d’analyse : héro/titre, zone de dépôt fichier (drag & drop), formats/limites indiqués, action parcourir/analyser, guide « comment récupérer alert.log », sections explicatives/CTA. **MVP à la demande** (pas de collecte planifiée). Mode d’entrée à préciser (upload fichier prioritaire d’après maquette). |
| 7 | `03_home_view.htm` | Documentation | Page structurée (cartes/sections) : situations courantes, guides pas-à-pas/liens, vue d’ensemble des domaines, navigation interne/CTA vers aide contextuelle si applicable. Contenu statique ou géré côté app selon implémentation MVP. |
| 8 | `04_home_view.htm` | Paramètres | Sections/panneaux : **Messagerie** (activation alerting email, SMTP host/port/user/password, TLS, expéditeur, langue emails, destinataires, options rapport quotidien/test), **Licence**, **Santé de oradbmon**, **Journal des envois** (aperçu + lien/état). MVP : UI + persistance config ; intégrations réelles (envoi SMTP effectif, collecte santé temps réel) à cadrer/stubber si besoin. |
| 9 | `05_home_view.htm` | Gestion utilisateurs | Tableau/liste utilisateurs (identifiant, nom affiché, rôle, actif, dernière connexion, actions), bouton « Nouvel utilisateur », actions par ligne (ex. réinitialiser, activer/désactiver, supprimer selon maquette/règles). |
| 10 | `05_home_view2.htm` | Popup nouvel utilisateur | Modale création : identifiant, nom affiché (optionnel), mot de passe, option « forcer changement à la 1ère connexion », rôle (Administrateur/Opérateur/Lecteur visibles), actions Annuler/Créer. |
| 11 | `06_home_view.htm` | Changement de langue FR/EN | Contrôle de langue dans le shell (sidebar/footer) avec options Français/English et reflet immédiat de la locale UI (i18n). |
| 12 | `07_home_view.htm` | Menu utilisateur connecté | Menu contextuel/dropdown sur utilisateur courant (avatar/initiale, nom, rôle) avec accès profil/détails, changement de mot de passe, déconnexion. |
| 13 | `07_home_view2.htm` | Popup changement de mot de passe | Modale : ancien mot de passe, nouveau, confirmation, règles de complexité affichées, validation/erreurs, actions Annuler/Mettre à jour. |

**Hors MVP (confirmé)** : métriques Oracle détaillées/collectes de performance, scheduler APScheduler/collectes périodiques automatiques et rétention avancée. Les écrans 01/02 doivent rester fonctionnels au niveau UI/flux MVP sans ces moteurs automatiques.

---

## 3. Structure de layout et patterns récurrents (à aligner)

### 3.1 Shell applicatif (post-login)
- **Sidebar gauche fixe/sombre** (thème sombre) :
  - En-tête logo + nom produit « oradbmon » + sous-titre « Supervision et diagnostic Oracle »
  - Navigation principale « Vue d'ensemble » : Supervision, Historique des alertes, Alertes Oracle (états actif/inactif visuellement marqués)
  - Section « Aide » : Documentation
  - Section « Système » : Paramètres, Utilisateurs, sélecteur de langue, menu utilisateur connecté
  - Indicateur statut système (« Système prêt ») + version en pied de sidebar
- **Zone principale (main)** :
  - En-tête de page sticky (titre, contexte, actions principales à droite)
  - Sous-barres de filtres/toolbar sticky selon écran
  - Contenu scrollable (cartes, tableaux, formulaires, panneaux)
  - Footer léger (légende, horodatage mise à jour, branding)

### 3.2 Composants/patterns UI observés
- **Cartes** (parc BDD, sections paramètres/documentation) avec bordures arrondies, ombres légères, accents couleur
- **Tableaux** avec en-tête sticky, tri, actions ligne, badges/statuts
- **Modales/popups** centrées avec overlay, en-tête, formulaire, pied d’actions (primaire/secondaire)
- **Badges/pills** (env TEST/PROD/DEV, statut supervision, rôles/états utilisateur)
- **Filtres** : chips, segments Cartes/Tableau, recherche, selects
- **Boutons primaires** en dégradé rouge→orange ; secondaires bordés/neutres ; icônes Lucide-like dans maquettes
- **États vides** avec icône + message explicatif
- **Formulaires** : labels clairs, champs avec focus ring orange, aide/contextual hints, toggles visibilité mot de passe

### 3.3 Responsive (intention)
- Maquettes desktop-first ; l’implémentation devra prévoir adaptation tablette/mobile (sidebar collapsible/drawer, tables scrollables, modales plein écran si nécessaire) tout en conservant la hiérarchie visuelle.

---

## 4. Repères de design tokens (guidage initial, à affiner en implémentation)

> Valeurs indicatives extraites de l’observation des maquettes ; à normaliser dans le thème PrimeVue/CSS variables lors du Lot frontend.

### 4.1 Couleurs
- **Brand / accents principaux** : rouge `#f80000` / `#ef4444` → orange `#ff6900` / `#f97316` (dégradés CTA, éléments actifs)
- **Fonds** : blanc `#ffffff`, gris très clairs `#f9fafb`, `#f3f4f6`, fonds teintés `orange-50`/dégradés doux pour pages spécifiques (login, analyse alert.log)
- **Sidebar** : fond sombre `#2d2926` → `#161513` (dégradé), texte blanc/grisé, hover/actif en tons orange/rouge clairs
- **Texte** : primaire `#111827/#1f2937`, secondaire `#4b5563/#6b7280`, muted `#9ca3af`
- **États** : succès/vert (système prêt, actif), warning/orange, erreur/rouge, info/bleu/violet selon badges env
- **Bordures** : `#e5e7eb`, `#d1d5db`, accents orange `#fed7aa/#fdba74`

### 4.2 Typographie
- Police sans-serif système/UI (stack moderne : Inter/Segoe UI/Roboto/sans-serif équivalent)
- Hiérarchie : titres page 20–32px+ selon écran, sous-titres 14–16px, corps 13–14px, labels/meta 11–12px
- Poids : 400/500/600/700 selon emphase

### 4.3 Espacements, rayons, ombres
- Rayons : 6–8px (inputs/boutons), 12–16px (cartes/modales), pills arrondies complètes
- Ombres : légères à moyennes (`shadow-sm/md/lg`) pour cartes/modales/headers
- Grilles et espacements réguliers (4/8px scale)

### 4.4 Iconographie
- Icônes style outline cohérent (Lucide dans maquettes). Prévoir set d’icônes équivalent en Vue/PrimeVue (PrimeIcons + icônes custom si besoin).

---

## 5. Ambiguïtés / points à clarifier (avant ou pendant implémentation des lots concernés)

1. **Écran « profil détaillé »** : `07_home_view.htm` mentionne l’accès au profil via le menu utilisateur ; aucune maquette dédiée distincte nommée explicitement fournie (hors menu/changement mot de passe). **Hypothèse MVP** : menu + déconnexion + changement mot de passe + page/panneau profil minimal si nécessaire, à confirmer.
2. **Historique des alertes (01_home_view)** : champs exacts d’une alerte, sources/types (seuil, `alert.log`, système), workflow acquittement/résolution, et mécanisme d’alimentation MVP sans collecte auto. **À définir au contrat API/modèle (Lot 3/4)**.
3. **Analyse `alert.log` (02_home_view)** : modes d’entrée MVP (upload uniquement ou aussi collage chemin/texte), taille limite, parsing côté backend/frontend, persistance des analyses/résultats.
4. **Paramètres (04_home_view)** : périmètre fonctionnel réel en MVP (envoi SMTP effectif, rapport quotidien, licence/santé/journal alimentés par quelles données) vs écrans/config persistée en mode partiel/stub.
5. **Gestion utilisateurs** : règles exactes (auto-suppression interdite, reset password flow, unicité identifiant, champs obligatoires), matrice permissions par rôle (admin/opérateur/lecteur) pour chaque action/écran.
6. **Connexion Oracle « Se connecter » vs « enregistrer »** dans popup enrôlement : comportement exact attendu (test, sauvegarde, ouverture immédiate dashboard ?) — métriques/dashboard live hors MVP métriques, donc à préciser.
7. **Collecte/Score/Supervision auto** affichés dans cartes/tableaux : sans scheduler/métriques, valeurs par défaut/états placeholder à définir pour cohérence visuelle.

---

## 6. Notes d’implémentation frontend

- Utiliser **PrimeVue** pour composants de base (DataTable, Dialog, InputText, Password, Dropdown/Select, Button, Tag/Badge, Toast, Menu, etc.) avec thème personnalisé aligné aux tokens ci-dessus.
- Centraliser les **tokens (CSS variables)** et classes utilitaires pour reproduire l’identité visuelle (dégradés, sidebar, badges env/statuts).
- Prévoir **i18n FR/EN** dès la fondation (vue 06) pour toutes les chaînes MVP.
- Les maquettes `*_supervision_view*.htm` détaillées seront traitées dans les phases post-MVP ; conserver une architecture de routing/layout extensible.

**ExternalScout (à prévoir avant implémentation frontend détaillée)** : Vue 3 + Vite + TypeScript + PrimeVue (structure SPA, routing, state management, theming/presets, composants formulaire/table/dialog/menu), et bonnes pratiques d’accessibilité/responsive.
