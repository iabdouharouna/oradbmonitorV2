// Scripts SQL de la page Journalisation — contenus extraits verbatim des reco
// Deynao (backend compilé `api.cp313-win_amd64.pyd`, clés `undo_retention` /
// `redo_multiplexing`, commentaires FR via `_sc()` bilingue).
// Interpolations : uniquement des valeurs live du payload (ts, rétention,
// n° de groupe) ; sinon placeholders `—` / `<n>` (anti-fabrication).

export interface ScriptMeta {
  online: boolean
  sysdba: boolean
  duration: string
  minVersion: string
  prerequisites: string
}

/** Métadonnées Deynao (`script_metadata`) — reco UNDO. */
export const UNDO_SCRIPT_META: ScriptMeta = {
  online: true,
  sysdba: false,
  duration: '< 1 min',
  minVersion: '11.2',
  prerequisites: 'Privilège ALTER SYSTEM requis'
}

/** Métadonnées Deynao (`script_metadata`) — reco REDO multiplexing. */
export const REDO_SCRIPT_META: ScriptMeta = {
  online: true,
  sysdba: false,
  duration: '5-15 min',
  minVersion: '11.2',
  prerequisites: 'Privilège ALTER DATABASE + ALTER SYSTEM requis'
}

export interface UndoScriptInput {
  tablespace?: string | null
  retentionSec?: number | null
  retentionMin?: number | null
}

/** Reco Deynao `undo_retention` — diagnostic + ALTER + vérif + rollback. */
export function undoRetentionScript(i: UndoScriptInput): string {
  const ts = i.tablespace || '—'
  const ret = i.retentionSec != null ? String(i.retentionSec) : '—'
  const min = i.retentionMin != null ? String(i.retentionMin) : '—'
  const prev = i.retentionSec != null ? String(i.retentionSec) : '<valeur_actuelle>'
  return `-- Diagnostic : vérifier la rétention actuelle
SELECT name, value FROM v$parameter WHERE name = 'undo_retention';
-- Tablespace UNDO : ${ts} — Valeur actuelle : ${ret}s (${min}min) — Cible : >=1800s (30min)

-- 2. Augmenter la rétention (en ligne, effet immédiat + persistant)
ALTER SYSTEM SET undo_retention = 1800 SCOPE=BOTH;

-- 3.
SELECT name, value FROM v$parameter WHERE name = 'undo_retention';

-- Rollback : restaurer la valeur précédente
-- ALTER SYSTEM SET undo_retention = ${prev} SCOPE=BOTH;`
}

/** Reco Deynao `redo_multiplexing` — diagnostic + ajout membre + rollback. */
export function redoMultiplexScript(groupNo: number | string): string {
  const n = groupNo
  return `-- Diagnostic : vérifier le multiplexage actuel
SELECT l.group#, l.members, lf.member AS file_path
FROM v$log l JOIN v$logfile lf ON l.group# = lf.group#
ORDER BY l.group#, lf.member;

-- 2. Ajouter un membre à chaque groupe sur un disque séparé
-- IMPORTANT : Utiliser un disque physique différent pour la redondance
-- Adapter les chemins selon votre infrastructure
-- ALTER DATABASE ADD LOGFILE MEMBER '<disk2_path>/redo_g${n}_b.log' TO GROUP ${n};
SELECT l.group#, l.members, lf.member
FROM v$log l JOIN v$logfile lf ON l.group# = lf.group#
ORDER BY l.group#;

-- Rollback : supprimer le membre ajouté (uniquement si le groupe a >= 2 membres)
-- ALTER DATABASE DROP LOGFILE MEMBER '<disk2_path>/redo_g1_b.log';`
}

/** Premier groupe REDO sans membre de protection (n° pour le script) ; `<n>` si absent. */
export function firstSingleMemberGroupNo(redo: Array<Record<string, any>>): string {
  const g = redo.find((x) => Number(x.members) < 2) ?? redo[0]
  const no = g?.['group#']
  return no != null && String(no) !== '' ? String(no) : '<n>'
}
