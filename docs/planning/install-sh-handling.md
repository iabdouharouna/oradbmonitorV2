# Handling de `install.sh` (racine du dépôt)

**Décision utilisateur (2026-11-20)** : **Ne pas toucher `install.sh`.**

## 1. Constat
- Fichier présent à la racine : `install.sh`
- Nature observée : script d’installation **OpenAgents Control** (téléchargement de composants depuis le dépôt `darrenhinde/OpenAgentsControl`, gestion d’un répertoire `.opencode`, logique d’installation interactive/non-interactive)
- Lien avec l’application cible **oradbmon** : **aucun lien fonctionnel identifié** avec le runtime, le build ou le déploiement de l’application de monitoring Oracle demandée

## 2. Règle de traitement (MVP et phases suivantes)
- **Ne pas modifier, renommer, déplacer ni supprimer** `install.sh` dans le cadre du développement oradbmon, sauf demande explicite ultérieure de l’utilisateur.
- **Ne pas s’appuyer** sur `install.sh` pour installer/exécuter/packager oradbmon.
- **Éviter tout effet de bord** :
  - ne pas écraser des fichiers/répertoires qu’il pourrait gérer (ex. `.opencode/`) sans nécessité
  - isoler scripts, configs et artefacts oradbmon (`backend/`, `frontend/`, `docs/`, scripts dédiés) du périmètre de ce script

## 3. Risques si modifié par erreur
- Rupture d’un outillage d’installation OpenAgents utilisé dans l’environnement utilisateur
- Comportements inattendus lors d’exécutions futures du script (téléchargements, écrasements, dépendances externes)
- Confusion entre installation de l’agent/outillage et installation de l’application oradbmon

## 4. Recommandations projet
- Documenter les procédures d’installation/exécution d’**oradbmon** séparément (README, `docs/planning/dev-and-build-workflow.md`, scripts dédiés dans un répertoire projet si nécessaire).
- Si un besoin d’automatisation d’installation oradbmon apparaît, créer un script dédié au projet (nom explicite, ex. `scripts/install-oradbmon.sh`) **uniquement après validation**, sans réutiliser ni altérer `install.sh`.
- Lors des revues de code/PR internes, vérifier qu’aucune diff ne touche `install.sh`.

## 5. Statut
- **État actuel** : fichier conservé tel quel, hors périmètre des modifications oradbmon.
