// Capacity recommendation engine — frontend port of Deynao's `capacity_score`
// module (extracted from `api.cp313-win_amd64.pyd`).
//
// Pure functions only: same input → same output, no side effects, no mutation of
// the input array. TEMP tablespaces are never recommended; every other
// tablespace is gated by the shared `zJ` classifier so this tab and the hero
// KPIs can never disagree on what needs attention.

import { classifyTablespace, type ClassifiableTablespace } from '@/utils/capacityClassify'
import { n, type TspaceRow } from '@/utils/capacityFormat'

export type CapacityRecoPriority = 'HIGH' | 'MEDIUM' | 'LOW'

export interface CapacityReco {
  priority: CapacityRecoPriority
  type: 'tablespace'
  tablespace_name: string
  title: string
  title_fr: string
  title_en: string
  description: string
  description_fr: string
  description_en: string
  action: string
  action_fr: string
  action_en: string
  sql_script: string
}

const PRIORITY_WEIGHT: Record<CapacityRecoPriority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }

/** `97.12` — at most two decimals, no useless trailing zero (Deynao payload style). */
function pctLabel(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return String(Math.round(value * 100) / 100)
}

/** `{remaining}` in GB — the unit is written by the sentence itself; `?` when unknown. */
function remainingGb(mb: unknown): string {
  if (typeof mb !== 'number' || !Number.isFinite(mb)) return '?'
  return n(mb / 1024, 1)
}

/** `{remaining}` in MB for the MAXSIZE sentence; `?` when unknown. */
function remainingMb(mb: unknown): string {
  if (typeof mb !== 'number' || !Number.isFinite(mb)) return '?'
  return n(mb, 1)
}

/** Shared FR script: verification query + the two extension options. */
function sqlScript(name: string): string {
  return `-- Vérifier l'espace disponible
SELECT file_name, ROUND(bytes/1024/1024, 2) as size_mb, ROUND(maxbytes/1024/1024, 2) as max_mb, autoextensible
FROM dba_data_files
WHERE tablespace_name = '${name}';

-- Option 1 : Augmenter MAXSIZE
ALTER DATABASE DATAFILE '/path/to/fichier.dbf' AUTOEXTEND ON NEXT 100M MAXSIZE 20G;

-- Option 2 : Activer autoextend (recommandé)
ALTER DATABASE DATAFILE '/path/to/fichier.dbf' AUTOEXTEND ON NEXT 100M MAXSIZE UNLIMITED;`
}

interface RecoDraft {
  priority: CapacityRecoPriority
  name: string
  titleFr: string
  titleEn: string
  descFr: string
  descEn: string
  actionFr: string
  actionEn: string
}

/** Assembles the bilingual payload; the plain fields mirror the FR variants. */
function buildReco(draft: RecoDraft): CapacityReco {
  return {
    priority: draft.priority,
    type: 'tablespace',
    tablespace_name: draft.name,
    title: draft.titleFr,
    title_fr: draft.titleFr,
    title_en: draft.titleEn,
    description: draft.descFr,
    description_fr: draft.descFr,
    description_en: draft.descEn,
    action: draft.actionFr,
    action_fr: draft.actionFr,
    action_en: draft.actionEn,
    sql_script: sqlScript(draft.name),
  }
}

/** Narrows a pane row to the shape the shared classifier accepts. */
function toClassifiable(row: TspaceRow): ClassifiableTablespace {
  return {
    name: row.name,
    used_pct: Number(row.pct),
    auto: row.auto,
    space_remaining_mb: typeof row.space_remaining_mb === 'number' ? row.space_remaining_mb : undefined,
    can_grow: typeof row.can_grow === 'boolean' ? row.can_grow : undefined,
  }
}

/** SYSTEM/SYSAUX above 80 %: always MEDIUM, wording depends on the 95 % line. */
function systemReco(name: string, pct: number, marginMb: unknown): CapacityReco {
  const p = pctLabel(pct)
  const gb = remainingGb(marginMb)

  if (pct >= 95) {
    return buildReco({
      priority: 'MEDIUM',
      name,
      titleFr: `Tablespace système ${name} saturé à ${p}%`,
      titleEn: `System tablespace ${name} saturated at ${p}%`,
      descFr: `Le tablespace système ${name} est à ${p}%. Malgré l'autoextend actif (${gb} GB restants), un tablespace système au-delà de 95 % expose la base à un risque de blocage de l'instance. Une intervention rapide est recommandée.`,
      descEn: `Despite active autoextend (${gb} GB remaining), a system tablespace above 95% exposes the database to a risk of instance lockup. A swift intervention is recommended.`,
      actionFr: `Étendre le tablespace système dès que possible (risque de blocage si saturation totale)`,
      actionEn: `Extend the system tablespace as soon as possible (risk of lockup if fully saturated)`,
    })
  }

  return buildReco({
    priority: 'MEDIUM',
    name,
    titleFr: `Tablespace système ${name} à ${p}% — situation à haut risque`,
    titleEn: `System tablespace ${name} at ${p}% — high-risk situation`,
    descFr: `Le tablespace système ${name} est à ${p}%. L'autoextend est actif (${gb} GB restants), mais un tablespace système au-delà de 90 % justifie une planification d'extension prioritaire.`,
    descEn: `The system tablespace ${name} is at ${p}%. Autoextend is active (${gb} GB remaining), but a system tablespace above 90% justifies a priority extension plan.`,
    actionFr: `Planifier l'extension du tablespace système dans une fenêtre courte (24-48h conseillé)`,
    actionEn: `Plan system tablespace extension in a short window (24-48h recommended)`,
  })
}

/** Critical, no autoextend: ORA-01653 is imminent, act now. */
function noAutoextendReco(name: string, pct: number): CapacityReco {
  const p = pctLabel(pct)
  return buildReco({
    priority: 'HIGH',
    name,
    titleFr: `Activer autoextend ou étendre ${name} (sans autoextend)`,
    titleEn: `Enable autoextend or extend ${name} (no autoextend)`,
    descFr: `${p}% et l'autoextend est désactivé. Tablespace critique : Risque imminent d'erreur ORA-01653 (impossible d'allouer un nouvel extent).`,
    descEn: `${p}% and autoextend is disabled. Critical tablespace: Imminent risk of ORA-01653 error (unable to allocate a new extent).`,
    actionFr: `Activer autoextend ou ajouter un datafile dès que possible (validation espace disque requise)`,
    actionEn: `Enable autoextend or add a datafile as soon as possible (disk space validation required)`,
  })
}

/** Critical with autoextend on: the MAXSIZE ceiling is the remaining lever. */
function maxsizeReco(name: string, pct: number, marginMb: unknown): CapacityReco {
  const p = pctLabel(pct)
  const mb = remainingMb(marginMb)
  return buildReco({
    priority: 'HIGH',
    name,
    titleFr: `Augmenter MAXSIZE de +50% (proche de saturation)`,
    titleEn: `Increase MAXSIZE by +50% (close to saturation)`,
    descFr: `Le tablespace ${name} est à ${p}% et ne peut plus grandir que de ${mb} MB. Tablespace critique : risque ORA-01653.`,
    descEn: `Tablespace ${name} is at ${p}% and can only grow by ${mb} MB. Critical tablespace: ORA-01653 risk.`,
    actionFr: `Augmenter MAXSIZE ou ajouter un datafile.`,
    actionEn: `Increase MAXSIZE or add a datafile.`,
  })
}

/** Monitoring → MEDIUM, attention → LOW; wording follows the autoextend flag. */
function watchReco(name: string, pct: number, marginMb: unknown, autoextend: boolean, monitoring: boolean): CapacityReco {
  const p = pctLabel(pct)
  const gb = remainingGb(marginMb)
  return buildReco({
    priority: monitoring ? 'MEDIUM' : 'LOW',
    name,
    titleFr: autoextend ? `Surveiller ${name} (autoextend activé)` : `Surveiller ${name} (sans autoextend)`,
    titleEn: autoextend ? `Monitor ${name} (autoextend enabled)` : `Monitor ${name} (no autoextend)`,
    descFr: autoextend
      ? `${p}% mais peut encore grandir de ${gb} GB grâce à l'autoextend. Surveiller la croissance.`
      : `${p}% et l'autoextend est désactivé. Surveiller la croissance et planifier une extension.`,
    descEn: autoextend
      ? `${p}% but can still grow by ${gb} GB thanks to autoextend. Monitor growth.`
      : `${p}% and autoextend is disabled. Monitor growth and plan an extension.`,
    actionFr: `Surveiller la croissance et planifier une extension future`,
    actionEn: `Monitor growth and plan a future extension`,
  })
}

/** One tablespace → at most one recommendation, or `null`. */
function recoForRow(row: TspaceRow): CapacityReco | null {
  const name = String(row.name)
  // TEMP is never classified and never recommended.
  if (name.toUpperCase().startsWith('TEMP')) return null

  const cls = classifyTablespace(toClassifiable(row))
  if (!cls.critical && !cls.monitoring && !cls.attention) return null

  const pct = Number(row.pct)
  const autoextend = String(row.auto).toUpperCase() === 'YES'
  const upper = name.toUpperCase()

  // System tablespaces keep their own wording and stay MEDIUM above 80 %.
  if ((upper === 'SYSTEM' || upper === 'SYSAUX') && pct > 80) {
    return systemReco(name, pct, row.space_remaining_mb)
  }

  if (cls.critical) {
    // Deynao raises the ceiling when autoextend is on but the MAXSIZE headroom
    // is under 2048 MB. A critical row with autoextend on always satisfies that
    // (low-margin rule ⇒ <2 GB left, can_grow=false ⇒ 0 MB left), so the MAXSIZE
    // lever is the only one left; without autoextend the lever is enabling it.
    return autoextend
      ? maxsizeReco(name, pct, row.space_remaining_mb)
      : noAutoextendReco(name, pct)
  }

  return watchReco(name, pct, row.space_remaining_mb, autoextend, cls.monitoring)
}

/**
 * Builds the recommendation list for the Capacity "Recommandations" tab.
 * Sorted HIGH → MEDIUM → LOW, then by descending usage inside a priority.
 */
export function buildCapacityRecommendations(tablespaces: TspaceRow[]): CapacityReco[] {
  const scored = tablespaces
    .map((row) => ({ row, reco: recoForRow(row) }))
    .filter((entry): entry is { row: TspaceRow; reco: CapacityReco } => entry.reco !== null)

  return scored
    .sort((a, b) => {
      const byPriority = PRIORITY_WEIGHT[a.reco.priority] - PRIORITY_WEIGHT[b.reco.priority]
      if (byPriority !== 0) return byPriority
      return Number(b.row.pct) - Number(a.row.pct)
    })
    .map((entry) => entry.reco)
}
