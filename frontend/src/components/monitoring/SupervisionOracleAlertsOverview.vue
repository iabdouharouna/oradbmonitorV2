<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (maquettes 12_supervision_view.htm +
// 12_supervision_view11.htm ; structures identiques vérifiées sur les 5
// captures overview : view, view11, view12-14).
// Sections portées (textes FR verbatim, confirmés par sondes d'existence) :
//  1. Bannière « Diagnostic alertes » — état sain verbatim :
//     « Posture saine — N alerte(s) d'information uniquement sur les H
//     dernières heures. Aucune intervention requise. Aucune alerte critique
//     sur la période. » (N = alertes message_level ≥ 3, H = windowHours).
//  2. Carte « Alertes récentes » (bundle SPA alerts.dashboard_overview.recent)
//     — badge {min(n,10)}/{n} title « N dernières sur M enregistrements
//     chargés » ; INVENTAIRE groupé façon J du bundle : alertes uniques
//     (code dérivé + message), représentative = horodatage le plus récent,
//     tri décroissant, plafond 10 ; code de chip dérivé façon JVe (ORA/TNS/DIAG
//     dans le message → carte mot-clé QVe → fallback « INFO » ; le message_type
//     V$DIAG (id numérique «4 ») n'est pas affiché) ; teintes de sévérité
//     (critical bg-red-50 / warning bg-orange-50 / info hover gray-50), chip
//     coloré catégorie×sévérité (ZVe), horodatage DD/MM/YYYY HH:MM:SS, message
//     tronqué, chevron ; title verbatim « Cliquer pour voir les détails de
//     cette alerte » ; clic → modal (Teleport hors de l'arbre d'onglet) ;
//     état vide « Aucune alerte récente ».
//  3. Carte « Codes observés (Top N) » (sondes « Top 4 » / « Top 6 ») + aide
//     aria-label « Hiérarchie de classification » + sous-titre verbatim
//     « Trié par impact (sévérité × occurrences brutes) » ; lignes title
//     « Filtrer … — N occurrences brutes · N alertes uniques (P%) » et
//     corps « N occ. » (sondes).
//
// Modal « Détails de l'alerte » (composant vee du bundle, textes DAe
// verbatim) : en-tête dégradé orange (cloche, code, chip sévérité,
// « Détectée le … », X) ; corps Classification (Code/Origine « Oracle ADR »/
// Niveau/Module « — »), Détails de l'incident (première/dernière occurrence
// + fréquence réelle groupée par message_type+message_text : « N occurrence
// brute(s) » du, sous-texte « cette alerte unique apparaît N fois dans
// alert.log » si N>1), Message original (alert.log) en pre sombre + Copier,
// Actions recommandées (boîte ambre no_recommendation.* verbatim, si
// sévérité avertissement/critique) ; pied : pill « Source : V$DIAG_ALERT_EXT »,
// « Copier tout », « Fermer ». Adaptations : Module/Ligne alert.log/section
// Agrégation non rendus (champs absents du payload7) ; retour copie = libellé
// « Copié! » (pas de toast dans l'app).
//
// GAPS documentés (zéro donnée inventée) :
//  1. (RÉSOLU) Élément à droite du titre carte « Alertes récentes » : badge
//     {min(n,10)}/{n} extrait de la maquette + du bundle.
//  2. Chips catégorie (« Autre », « Datafile / Tablespace »…) : la catégorie
//     est calculée par le backend de référence (« source backend ») mais
//     absente du payload alerts (7 champs) → non rendues.
//  3. (RÉSOLU) Clic détail d'alerte → modal vee portée (voir ci-dessus) ;
//     filtre vers l'Analyse détaillée toujours non porté (aucun émit contrat).
//  4. Clé de regroupement « codes » : la maquette regroupe code+catégorie ;
//     catégorie absente → regroupement par code dérivé (JVe/QVe) seul →
//     groupes potentiellement uniques.
//  5. Formule d'« impact » exacte non extractible → tri composé :
//     sévérité minimale du groupe (non classée en dernier) puis occurrences
//     brutes décroissantes.
//  6. Plafond « Top » non extractible (captures « Top 4 » et « Top 6 ») →
//     plafond 10.
//  7. États non sains de la bannière non capturés (seule la posture saine
//     figure dans les captures) → textes crit/warn composés à partir des
//     seuils du contrat (≤ 1 critique, = 2 avertissement).
//  8. Sous-titre éventuel de la carte « Alertes récentes » : en-tête maquette
//     sans « pb-2 » (contrairement à la carte Top) → non rendu.
//  9. (RÉSOLU) Plafond de lignes « Alertes récentes » :10, confirmé par le
//     badge maquette « 10/12 » et le slice(0,10) du bundle.
//  10. Contenu du tooltip d'aide « Hiérarchie de classification » (radix
//      fermé dans les captures) non extractible → bouton conservé avec
//      title/aria-label natifs, sans bulle sur mesure.
// Anti-fabrication : chiffres = alerts uniquement ; « — » si valeur absente ;
// !hasReal → « Aucune donnée collectée. ».
import { computed, ref } from 'vue'

const props = defineProps<{
  hasReal: boolean
  alerts: Array<Record<string, any>>
  windowHours: number
}>()

/** Textes FR verbatim maquette série12 + bundle (DAe/recent) + fratrie. */
const T = {
  diagTitle: 'Diagnostic alertes',
  recentTitle: 'Alertes récentes',
  codesSub: 'Trié par impact (sévérité × occurrences brutes)',
  rowTitle: 'Cliquer pour voir les détails de cette alerte',
  helpLabel: 'Hiérarchie de classification',
  noData: 'Aucune donnée collectée.',
  noRecent: 'Aucune alerte récente',
  none: '—',
  // Badge « Alertes récentes » (maquette : title + {min(n,10)}/{n}).
  badgeTitle: (shown: number, total: number) => `${shown} dernières sur ${total} enregistrements chargés`,
  // Modal (DAe verbatim).
  modalTitle: 'Détails de l\'alerte',
  fCode: 'Code',
  fOrigin: 'Origine',
  fLevel: 'Niveau',
  fModule: 'Module',
  fFirst: 'Première occurrence',
  fLast: 'Dernière occurrence',
  fFreq: 'Fréquence',
  detectedOn: 'Détectée le ',
  secClassification: 'Classification',
  secIncident: 'Détails de l\'incident',
  secMessage: 'Message original (alert.log)',
  secActions: 'Actions recommandées',
  originTooltip: 'Code Oracle standard issu de l\'ADR (Automatic Diagnostic Repository).',
  origin: 'Oracle ADR',
  module: '—',
  copy: 'Copier',
  copyAll: 'Copier tout',
  copied: 'Copié!',
  close: 'Fermer',
  source: 'Source : V$DIAG_ALERT_EXT',
  // Fréquence (du du bundle) + sous-texte non agrégé (p > 1).
  freqOne: '1 occurrence brute',
  freqN: (n: number) => `${n.toLocaleString('fr-FR')} occurrences brutes`,
  freqSub: (n: number) => `cette alerte unique apparaît ${n.toLocaleString('fr-FR')} fois dans alert.log`,
  // no_recommendation.* (LAe verbatim).
  noRecTitle: 'Recommandation non disponible',
  noRecMsg: 'Aucune recommandation générée automatiquement pour cette alerte (occurrence rare ou erreur non référencée).',
  noRecAction: 'Analyse DBA requise si le problème persiste.'
} as const

/** message_level → nombre (absent/non numérique → null, jamais fabriqué). */
function levelOf(a: Record<string, any>): number | null {
  const raw = a?.message_level
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw))) return Number(raw)
  return null
}

/** Comptages par seuil du contrat (règles KPI/score parent). */
const counts = computed(() => {
  let crits = 0
  let warns = 0
  let infos = 0
  for (const a of props.alerts) {
    const n = levelOf(a)
    if (n == null) continue
    if (n <= 1) crits++
    else if (n === 2) warns++
    else infos++
  }
  return { crits, warns, infos }
})

/**
 * Bannière diagnostic : état sain = verbatim maquette ; états crit/warn
 * composés (non capturés — gap 7) à partir des seuils du contrat.
 */
const banner = computed(() => {
  const { crits, warns, infos } = counts.value
  const h = props.windowHours
  if (crits > 0) {
    return {
      tone: 'crit',
      icon: 'pi-exclamation-triangle',
      message: `${crits} alerte(s) critique(s) détectée(s) sur les ${h} dernières heures. Investigation requise dans l'onglet Analyse détaillée.`
    }
  }
  if (warns > 0) {
    return {
      tone: 'warn',
      icon: 'pi-exclamation-triangle',
      message: `${warns} avertissement(s) détecté(s) sur les ${h} dernières heures. ${infos} alerte(s) d'information. Consultez l'onglet Analyse détaillée.`
    }
  }
  return {
    tone: 'good',
    icon: 'pi-check-circle',
    message: `Posture saine — ${infos} alerte(s) d'information uniquement sur les ${h} dernières heures. Aucune intervention requise. Aucune alerte critique sur la période.`
  }
})

/** Code affiché : dérivé façon JVe Deynao (voir deriveCode) — le
 *  message_type du payload est un id numérique V$DIAG («4 ») sans valeur
 *  d'affichage. */
function codeOf(a: Record<string, any>): string {
  return deriveCode(a).code
}

/**
 * Carte mot-clé Deynao (QVe) : [mot-clé, code] dans l'ordre d'insertion du
 * bundle ; toutes les entrées sont de catégorie « system_event ».
 */
const QVE: ReadonlyArray<readonly [string, string]> = [
  ['shutdown', 'SHUTDOWN'], ['startup', 'STARTUP'], ['started', 'STARTUP'], ['starting', 'STARTUP'],
  ['instance startup', 'STARTUP'], ['database startup', 'STARTUP'],
  ['shutdown immediate', 'SHUTDOWN'], ['shutdown abort', 'SHUTDOWN'], ['shutdown normal', 'SHUTDOWN'],
  ['mounted', 'MOUNT'], ['opened', 'OPEN'], ['closed', 'CLOSE'],
  ['archived', 'ARCHIVE'], ['archival started', 'ARCHIVE'], ['archival stopped', 'ARCHIVE'],
  ['archiving', 'ARCHIVE'], ['archive', 'ARCHIVE'],
  ['checkpoint', 'CHECKPOINT'], ['ckpt', 'CHECKPOINT'],
  ['sga', 'MEMORY'], ['pga', 'MEMORY'], ['memory', 'MEMORY'], ['buffer', 'MEMORY'], ['allocated', 'MEMORY'],
  ['process', 'PROCESS'], ['pid:', 'PROCESS'], ['starting oracle instance', 'PROCESS'],
  ['background process', 'PROCESS'], ['vktm', 'PROCESS'], ['smon', 'PROCESS'], ['pmon', 'PROCESS'], ['lgwr', 'PROCESS'],
  ['dispatcher', 'NETWORK'], ['listener', 'NETWORK'], ['network', 'NETWORK'],
  ['thread', 'REDO'], ['redo', 'REDO'], ['log sequence', 'REDO'],
  ['tablespace', 'STORAGE'], ['datafile', 'STORAGE'], ['tempfile', 'STORAGE'],
  ['recovery', 'BACKUP'], ['backup', 'BACKUP'], ['restore', 'BACKUP'],
  ['parameter', 'CONFIG'], ['spfile', 'CONFIG'], ['init.ora', 'CONFIG'], ['pfile', 'CONFIG']
] as const

type CodeCat = 'oracle_error' | 'diagnostic' | 'system_event' | 'unknown'

/** Dérivation de code façon JVe du bundle : ORA/TNS/DIAG dans le message,
 *  sinon carte mot-clé QVe, sinon fallback Deynao « INFO ». */
function deriveCode(a: Record<string, any>): { code: string; cat: CodeCat } {
  const text = String(a?.message_text ?? '')
  const m = text.match(/\b(ORA|TNS|DIAG)-\d+\b/i)
  if (m) {
    const code = m[0].toUpperCase()
    return { code, cat: /^(ORA|TNS)-/.test(code) ? 'oracle_error' : 'diagnostic' }
  }
  const lower = text.toLowerCase()
  for (const [kw, code] of QVE) {
    if (lower.includes(kw)) return { code, cat: 'system_event' }
  }
  return { code: 'INFO', cat: 'unknown' }
}

/** Horodatage payload « YYYY-MM-DD HH:MM:SS » → « DD/MM/YYYY HH:MM:SS ». */
function fmtTs(v: unknown): string {
  const s = String(v ?? '').trim()
  if (!s) return T.none
  const t = Date.parse(s.replace(' ', 'T'))
  if (!Number.isFinite(t)) return T.none
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** Message affiché (vide → « — »). */
function msgOf(a: Record<string, any>): string {
  return String(a?.message_text ?? '').trim() || T.none
}

interface CodeGroup {
  code: string
  raw: number
  uniques: number
  pct: number
  sev: number | null
}

/**
 * « Codes observés (Top N) » : regroupement par message_type (gap 4),
 * occurrences brutes = alertes du groupe, uniques = message_text distincts,
 * part = raw / total alertes. Tri « impact » composé (gap 5) :
 * sévérité minimale croissante (null en dernier) puis raw décroissantes.
 * Plafond 10 (gap 6).
 */
const codeGroups = computed<CodeGroup[]>(() => {
  const map = new Map<string, { raw: number; texts: Set<string>; sev: number | null }>()
  for (const a of props.alerts) {
    const code = codeOf(a)
    let g = map.get(code)
    if (!g) {
      g = { raw: 0, texts: new Set<string>(), sev: null }
      map.set(code, g)
    }
    g.raw++
    g.texts.add(String(a?.message_text ?? ''))
    const lvl = levelOf(a)
    if (lvl != null && (g.sev == null || lvl < g.sev)) g.sev = lvl
  }
  const denom = props.alerts.length || 1
  return [...map.entries()]
    .map(([code, g]) => ({
      code,
      raw: g.raw,
      uniques: g.texts.size,
      pct: Math.round((g.raw / denom) * 100),
      sev: g.sev
    }))
    .sort(
      (x, y) =>
        (x.sev ?? Number.MAX_SAFE_INTEGER) - (y.sev ?? Number.MAX_SAFE_INTEGER) ||
        y.raw - x.raw ||
        x.code.localeCompare(y.code)
    )
    .slice(0, 10)
})

/** Titre dynamique « Codes observés (Top N) » ; aucun groupe → « — ». */
const codesTitle = computed(
  () => `Codes observés (Top ${codeGroups.value.length > 0 ? codeGroups.value.length : T.none})`
)

/** Pluriels verbatim de la maquette (« 987 occurrences brutes · 3 alertes uniques (100%) »). */
function groupTitle(g: CodeGroup): string {
  const occ = `${g.raw} occurrence${g.raw > 1 ? 's' : ''} brute${g.raw > 1 ? 's' : ''}`
  const uniq = `${g.uniques} alerte${g.uniques > 1 ? 's' : ''} unique${g.uniques > 1 ? 's' : ''}`
  return `Filtrer ${g.code} dans l'Analyse détaillée — ${occ} · ${uniq} (${g.pct}%)`
}

/** Compteur abrégé du corps de ligne (« 987 occ. » — sonde maquette). */
function occLabel(raw: number): string {
  return `${raw} occ.`
}

/* ---------- Carte « Alertes récentes » : tri, plafond10, sévérité (bundle) ---------- */

type Sev = 'critical' | 'warning' | 'info'

/** message_level → sévérité du contrat (≤1 critique, =2 avertissement). */
function sevOf(a: Record<string, any>): Sev {
  const n = levelOf(a)
  if (n == null) return 'info'
  if (n <= 1) return 'critical'
  if (n === 2) return 'warning'
  return 'info'
}

/** Chip de ligne façon ZVe + eGe du bundle : couleur catégorie×sévérité + title. */
function chipInfo(a: Record<string, any>): { cls: string; title: string } {
  const { code, cat } = deriveCode(a)
  const sev = sevOf(a)
  let cls: string
  if (cat === 'oracle_error' || cat === 'diagnostic') {
    cls = sev === 'critical' ? 'c-red' : sev === 'warning' ? 'c-orange' : 'c-blue'
  } else if (cat === 'system_event') {
    cls =
      code === 'STARTUP' || code === 'MOUNT' || code === 'OPEN'
        ? 'c-green'
        : code === 'SHUTDOWN' || code === 'CLOSE'
          ? 'c-orange'
          : 'c-blue'
  } else {
    cls = 'c-gray'
  }
  const title =
    cat === 'oracle_error'
      ? `Erreur Oracle ${code} - Sévérité: ${sev}`
      : cat === 'diagnostic'
        ? `Diagnostic Oracle ${code} - Information système`
        : cat === 'system_event'
          ? `Événement système: ${code}`
          : `Information générale: ${code}`
  return { cls, title }
}

function sevRowClass(a: Record<string, any>): string {
  const s = sevOf(a)
  return s === 'critical' ? 'sev-critical' : s === 'warning' ? 'sev-warning' : 'sev-info'
}

/** Horodatage « YYYY-MM-DD HH:MM:SS » → ms (invalide →0, jamais fabriqué). */
function tsMs(v: unknown): number {
  const t = Date.parse(String(v ?? '').replace(' ', 'T'))
  return Number.isFinite(t) ? t : 0
}

/**
 * Inventaire façon Deynao (J du bundle) : alertes uniques (code dérivé +
 * message), représentative = horodatage le plus récent, tri décroissant.
 */
const groupedAlerts = computed(() => {
  const map = new Map<string, { row: Record<string, any>; ts: number }>()
  for (const a of props.alerts) {
    const key = `${deriveCode(a).code}|${String(a?.message_text ?? '')}`
    const ts = tsMs(a.originating_timestamp)
    const cur = map.get(key)
    if (!cur || ts > cur.ts) map.set(key, { row: a, ts })
  }
  return [...map.values()].sort((x, y) => y.ts - x.ts)
})

/** Lignes affichées : plafond Deynao10 sur l'inventaire groupé. */
const recentAlerts = computed(() => groupedAlerts.value.slice(0, 10).map((e) => e.row))

/** Badge Deynao : {min(n,10)}/{n} sur l'inventaire (J.length du bundle). */
const recentBadge = computed(() => ({
  shown: Math.min(groupedAlerts.value.length, 10),
  total: groupedAlerts.value.length
}))

/* ---------- Modal « Détails de l'alerte » (composant vee du bundle) ---------- */

const selected = ref<Record<string, any> | null>(null)
const modalOpen = ref(false)

function openAlert(a: Record<string, any>): void {
  selected.value = a
  modalOpen.value = true
}
function closeModal(): void {
  modalOpen.value = false
}

/** Code brut (message_type) ; vide → « Alerte » (défaut Deynao d = error_code || "Alerte"). */
/** Code dérivé du sélectionné (JVe) ; « INFO » (inconnu) → défaut Deynao « Alerte ». */
const modalDerived = computed(() => (selected.value ? deriveCode(selected.value) : null))
const modalCode = computed(() => {
  const d = modalDerived.value
  if (!d || d.code === 'INFO') return 'Alerte'
  return d.code
})
const modalHasCode = computed(() => !!modalDerived.value && modalDerived.value.code !== 'INFO')
const modalSev = computed<Sev>(() => (selected.value ? sevOf(selected.value) : 'info'))
const modalSevLabel = computed(() =>
  modalSev.value === 'critical' ? 'Critique' : modalSev.value === 'warning' ? 'Avertissement' : 'Info'
)
const modalSevCls = computed(() =>
  modalSev.value === 'critical' ? 's-crit' : modalSev.value === 'warning' ? 's-warn' : 's-info'
)
const modalTs = computed(() => (selected.value ? fmtTs(selected.value.originating_timestamp) : T.none))
const modalMsg = computed(() => (selected.value ? msgOf(selected.value) : T.none))

/**
 * Occurrences réelles du même (message_type, message_text) dans le payload :
 * fréquence + première/dernière occurrence (aucune donnée fabriquée).
 */
const modalGroup = computed(() => {
  const a = selected.value
  if (!a) return { freq: 1, first: modalTs.value, last: modalTs.value }
  const code = deriveCode(a).code
  const text = String(a.message_text ?? '')
  const same = props.alerts.filter(
    (x) => deriveCode(x).code === code && String(x?.message_text ?? '') === text
  )
  const times = same.map((x) => tsMs(x.originating_timestamp)).filter((t) => t > 0)
  // Format payload « DD/MM/YYYY HH:MM:SS » (même convention que fmtTs).
  const fmtMs = (ms: number) => {
    const d = new Date(ms)
    const p = (n: number) => String(n).padStart(2, '0')
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  }
  const first = times.length ? fmtMs(Math.min(...times)) : modalTs.value
  const last = times.length ? fmtMs(Math.max(...times)) : modalTs.value
  return { freq: same.length || 1, first, last }
})

const modalFreqLabel = computed(() =>
  modalGroup.value.freq > 1 ? T.freqN(modalGroup.value.freq) : T.freqOne
)
/** Sous-texte fréquence Deynao si p>1 (lignes brutes non agrégées). */
const modalFreqSub = computed(() =>
  modalGroup.value.freq > 1 ? T.freqSub(modalGroup.value.freq) : null
)
/** Note d'en-tête Deynao si p>1 : « • Cette alerte unique apparaît N fois… ». */
const modalHeaderFreq = computed(() => {
  const f = modalGroup.value.freq
  return f > 1 ? ` • Cette alerte unique apparaît ${f.toLocaleString('fr-FR')} fois dans la fenêtre` : ''
})

const copiedMsg = ref(false)
const copiedAll = ref(false)

async function copyMessage(): Promise<void> {
  if (!selected.value) return
  try {
    await navigator.clipboard.writeText(msgOf(selected.value))
    copiedMsg.value = true
    setTimeout(() => (copiedMsg.value = false), 2000)
  } catch {
    /* presse-papiers indisponible : silencieux */
  }
}

async function copyAll(): Promise<void> {
  if (!selected.value) return
  const lines = [
    `Code: ${modalCode.value}`,
    `Niveau: ${modalSevLabel.value}`,
    `Origine: ${T.origin}`,
    `${T.fFirst}: ${modalGroup.value.first}`,
    `${T.fLast}: ${modalGroup.value.last}`,
    `${T.fFreq}: ${modalFreqLabel.value}`,
    '',
    'Message:',
    msgOf(selected.value)
  ]
  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    copiedAll.value = true
    setTimeout(() => (copiedAll.value = false), 2000)
  } catch {
    /* presse-papiers indisponible : silencieux */
  }
}
</script>

<template>
  <div class="tab-pane">
    <!-- Collecte absente : convention du contrat -->
    <div v-if="!hasReal" class="muted">{{ T.noData }}</div>

    <template v-else>
      <!-- 1. Bannière « Diagnostic alertes » (maquette : bg green-50 +
           border-l-4 green-300 ; icône cercle-check) -->
      <div class="pi-banner" :class="`t-${banner.tone}`">
        <i class="pi" :class="banner.icon" aria-hidden="true"></i>
        <div class="pi-banner-body">
          <h3 class="pi-banner-title">{{ T.diagTitle }}</h3>
          <p class="pi-banner-text">{{ banner.message }}</p>
        </div>
      </div>

      <!-- 2. Carte « Alertes récentes » (bundle SPA : badge {n}/{total},
           lignes triées desc, plafond 10, teintes sévérité, clic → modal) -->
      <article class="content-card">
        <div class="pi-card-head">
          <h3 class="pi-card-title">
            <span class="pi-card-title-left">
              <i class="pi pi-clock" aria-hidden="true"></i><span>{{ T.recentTitle }}</span>
            </span>
            <span class="recent-badge" :title="T.badgeTitle(recentBadge.shown, recentBadge.total)">
              {{ recentBadge.shown }}/{{ recentBadge.total }}
            </span>
          </h3>
        </div>
        <div class="pi-card-body">
          <div v-if="alerts.length === 0" class="pi-empty"><p>{{ T.noRecent }}</p></div>
          <div v-else class="pi-list">
            <div
              v-for="(a, i) in recentAlerts" :key="i"
              class="pi-alert" :class="sevRowClass(a)"
              :title="T.rowTitle"
              role="button" tabindex="0"
              @click="openAlert(a)"
              @keydown.enter="openAlert(a)"
            >
              <div class="pi-alert-main">
                <div class="pi-alert-meta">
                  <span class="pi-code-chip" :class="chipInfo(a).cls" :title="chipInfo(a).title"><span>{{ codeOf(a) }}</span></span>
                  <span class="pi-alert-time">{{ fmtTs(a.originating_timestamp) }}</span>
                </div>
                <p class="pi-alert-msg">{{ msgOf(a) }}</p>
              </div>
              <i class="pi pi-chevron-right pi-alert-chevron" aria-hidden="true"></i>
            </div>
          </div>
        </div>
      </article>

      <!-- 3. Carte « Codes observés (Top N) » (icône cible + aide) -->
      <article class="content-card">
        <div class="pi-card-head has-sub">
          <h3 class="pi-card-title">
            <span class="pi-card-title-left">
              <i class="pi pi-bullseye" aria-hidden="true"></i><span>{{ codesTitle }}</span>
            </span>
            <button
              type="button" class="pi-help"
              :title="T.helpLabel" :aria-label="T.helpLabel"
            >
              <i class="pi pi-question-circle" aria-hidden="true"></i>
            </button>
          </h3>
          <p class="pi-card-sub">{{ T.codesSub }}</p>
        </div>
        <div class="pi-card-body">
          <div v-if="codeGroups.length === 0" class="muted">{{ T.none }}</div>
          <div v-else class="pi-list">
            <div
              v-for="g in codeGroups" :key="g.code"
              class="pi-code-row" :title="groupTitle(g)"
            >
              <span class="pi-code-chip">{{ g.code }}</span>
              <span class="pi-code-occ">{{ occLabel(g.raw) }}</span>
            </div>
          </div>
        </div>
      </article>
    </template>

    <!-- Modal « Détails de l'alerte » (vee Deynao) — Teleport : rendue hors
         de l'arbre d'onglet pour un overlay pleine page. -->
    <Teleport to="body">
      <div v-if="modalOpen && selected" class="alrt-overlay" @click="closeModal">
      <div class="alrt-modal" role="dialog" aria-modal="true" :aria-label="T.modalTitle" @click.stop>
        <!-- En-tête dégradé orange -->
        <div class="alrt-head">
          <div class="alrt-head-left">
            <div class="alrt-head-icon"><i class="pi pi-bell" aria-hidden="true"></i></div>
            <div>
              <div class="alrt-head-title-row">
                <h2 class="alrt-head-title">{{ modalCode }}</h2>
                <span class="alrt-sev" :class="modalSevCls">{{ modalSevLabel }}</span>
              </div>
              <p class="alrt-head-sub">
                <i class="pi pi-clock" aria-hidden="true"></i>
                <span>{{ T.detectedOn }}{{ modalTs }}{{ modalHeaderFreq }}</span>
              </p>
            </div>
          </div>
          <button type="button" class="alrt-x" :aria-label="T.close" @click="closeModal">
            <i class="pi pi-times" aria-hidden="true"></i>
          </button>
        </div>

        <!-- Corps scrollable -->
        <div class="alrt-scroll">
          <div class="alrt-body">
            <!-- Classification -->
            <section>
              <h3 class="alrt-sec"><span class="alrt-sec-bar" aria-hidden="true"></span>{{ T.secClassification }}</h3>
              <div class="alrt-grid">
                <div class="alrt-fld">
                  <div class="alrt-fld-label">{{ T.fCode }}</div>
                  <div class="alrt-fld-value mono">{{ modalCode }}</div>
                </div>
                <div class="alrt-fld">
                  <div class="alrt-fld-label">{{ T.fOrigin }}</div>
                  <div class="alrt-fld-value">
                    <span class="alrt-origin">{{ T.origin }}</span>
                    <i class="pi pi-info-circle alrt-help" :title="T.originTooltip" :aria-label="T.originTooltip" aria-hidden="true"></i>
                  </div>
                </div>
                <div class="alrt-fld">
                  <div class="alrt-fld-label">{{ T.fLevel }}</div>
                  <div class="alrt-fld-value"><span class="alrt-sev-inline" :class="modalSevCls">{{ modalSevLabel }}</span></div>
                </div>
                <div class="alrt-fld">
                  <div class="alrt-fld-label">{{ T.fModule }}</div>
                  <div class="alrt-fld-value muted-val">{{ T.module }}</div>
                </div>
              </div>
            </section>

            <!-- Détails de l'incident -->
            <section>
              <h3 class="alrt-sec"><span class="alrt-sec-bar" aria-hidden="true"></span>{{ T.secIncident }}</h3>
              <div class="alrt-grid">
                <div class="alrt-fld">
                  <div class="alrt-fld-label">{{ T.fFirst }}</div>
                  <div class="alrt-fld-value"><i class="pi pi-clock alrt-fld-ico" aria-hidden="true"></i>{{ modalGroup.first }}</div>
                </div>
                <div class="alrt-fld">
                  <div class="alrt-fld-label">{{ T.fLast }}</div>
                  <div class="alrt-fld-value"><i class="pi pi-clock alrt-fld-ico" aria-hidden="true"></i>{{ modalGroup.last }}</div>
                </div>
                <div class="alrt-fld span2">
                  <div class="alrt-fld-label">{{ T.fFreq }}</div>
                  <div class="alrt-fld-value">
                    <span class="alrt-freq">
                      <strong>{{ modalFreqLabel }}</strong>
                      <span v-if="modalFreqSub" class="alrt-freq-sub">{{ modalFreqSub }}</span>
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <!-- Message original (alert.log) -->
            <section>
              <h3 class="alrt-sec"><span class="alrt-sec-bar" aria-hidden="true"></span>{{ T.secMessage }}</h3>
              <div class="alrt-pre-wrap">
                <pre class="alrt-pre">{{ modalMsg }}</pre>
                <button type="button" class="alrt-copy" @click="copyMessage">
                  <i class="pi pi-copy" aria-hidden="true"></i>{{ copiedMsg ? T.copied : T.copy }}
                </button>
              </div>
            </section>

            <!-- Actions recommandées (sévérité avertissement/critique) -->
            <section v-if="modalHasCode && (modalSev === 'warning' || modalSev === 'critical')">
              <h3 class="alrt-sec"><span class="alrt-sec-bar" aria-hidden="true"></span>{{ T.secActions }}</h3>
              <div class="alrt-norec">
                <div class="alrt-norec-icon"><i class="pi pi-info-circle" aria-hidden="true"></i></div>
                <div>
                  <div class="alrt-norec-title">{{ T.noRecTitle }}</div>
                  <div class="alrt-norec-text">{{ T.noRecMsg }} {{ T.noRecAction }}</div>
                </div>
              </div>
            </section>
          </div>
        </div>

        <!-- Pied -->
        <div class="alrt-foot">
          <span class="alrt-source">{{ T.source }}</span>
          <div class="alrt-foot-actions">
            <button type="button" class="alrt-btn outline" @click="copyAll">
              <i class="pi pi-copy" aria-hidden="true"></i>{{ copiedAll ? T.copied : T.copyAll }}
            </button>
            <button type="button" class="alrt-btn primary" @click="closeModal">{{ T.close }}</button>
          </div>
        </div>
      </div>
    </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées frères) */
.tab-pane { display: flex; flex-direction: column; gap: 1.5rem; animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
/* Carte canonique ; padding interne = p-4 en-tête/corps maquette (bordure
   sous l'en-tête pleine largeur) */
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 0; }
.muted { color: #6b7280; font-size: .84rem; }

/* Bannière diagnostic (maquette : p-4 bg-green-50 border-l-4 green-300) */
.pi-banner { display: flex; align-items: flex-start; gap: .75rem; padding: 1rem; border-radius: .5rem; border-left: 4px solid; }
.pi-banner.t-good { background: #f0fdf4; border-color: #86efac; }
.pi-banner.t-warn { background: #fffbeb; border-color: #fcd34d; }
.pi-banner.t-crit { background: #fef2f2; border-color: #fecaca; }
.pi-banner > i { font-size: 1.1rem; margin-top: .1rem; flex-shrink: 0; }
.pi-banner.t-good > i { color: #16a34a; }
.pi-banner.t-warn > i { color: #d97706; }
.pi-banner.t-crit > i { color: #dc2626; }
.pi-banner-body { min-width: 0; }
.pi-banner-title { margin: 0 0 .25rem; font-size: .875rem; font-weight: 700; }
.pi-banner.t-good .pi-banner-title { color: #14532d; }
.pi-banner.t-warn .pi-banner-title { color: #92400e; }
.pi-banner.t-crit .pi-banner-title { color: #7f1d1d; }
.pi-banner-text { margin: 0; font-size: .875rem; line-height: 1.625; }
.pi-banner.t-good .pi-banner-text { color: #166534; }
.pi-banner.t-warn .pi-banner-text { color: #92400e; }
.pi-banner.t-crit .pi-banner-text { color: #991b1b; }

/* Cartes : en-tête p-4 (border-b) + corps p-4 (maquette) */
.pi-card-head { padding: 1rem; border-bottom: 1px solid #e5e7eb; }
.pi-card-head.has-sub { padding-bottom: .5rem; }
.pi-card-title { display: flex; align-items: center; justify-content: space-between; gap: .5rem; margin: 0; font-size: 1rem; font-weight: 600; color: #111827; }
.pi-card-title-left { display: flex; align-items: center; gap: .5rem; min-width: 0; }
.pi-card-title-left i { color: #f97316; font-size: .95rem; }
.pi-card-sub { margin: .35rem 0 0; font-size: .6875rem; color: #6b7280; }
.pi-card-body { padding: 1rem; }
.pi-help { display: inline-flex; align-items: center; justify-content: center; padding: .15rem; border: 0; background: transparent; color: #9ca3af; font-size: .875rem; cursor: help; transition: color .15s; }
.pi-help:hover { color: #6b7280; }

/* Listes de lignes (gap maquette space-y-2) */
.pi-list { display: flex; flex-direction: column; gap: .5rem; }

/* Ligne alerte récente (maquette : p-2.5 rounded-lg hover gray-50) */
.pi-alert { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .625rem; border-radius: .5rem; transition: background .15s; }
.pi-alert:hover { background: #f9fafb; }
.pi-alert-main { flex: 1; min-width: 0; }
.pi-alert-meta { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; margin-bottom: .25rem; }
.pi-alert-time { font-size: .75rem; color: #6b7280; }
.pi-alert-msg { margin: 0; font-size: .875rem; color: #374151; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pi-alert-chevron { font-size: .75rem; color: #9ca3af; margin-left: .5rem; flex-shrink: 0; }

/* Chip de code (maquette : bg-blue-100 text-blue-800 border-blue-200) */
.pi-code-chip { display: inline-flex; align-items: center; padding: .125rem .5rem; border: 1px solid #bfdbfe; border-radius: .25rem; background: #dbeafe; color: #1e40af; font-size: .75rem; font-weight: 500; }

/* Ligne « Codes observés » (maquette : p-2.5 bg-gray-50 hover gray-100) */
.pi-code-row { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .625rem; background: #f9fafb; border-radius: .5rem; transition: background .15s; }
.pi-code-row:hover { background: #f3f4f6; }
.pi-code-occ { font-size: .8rem; font-weight: 700; color: #374151; font-variant-numeric: tabular-nums; white-space: nowrap; }

@media (max-width: 640px) {
  .pi-card-title { flex-wrap: wrap; }
  .pi-alert-meta { gap: .375rem; }
}

/* ---------- Carte « Alertes récentes » : badge + teintes + chips (bundle) ---------- */
.recent-badge {
  display: inline-flex;
  align-items: center;
  padding: .125rem .5rem;
  border: 1px solid #e5e7eb;
  border-radius: .25rem;
  background: #fff;
  color: #6b7280;
  font-size: .75rem;
  font-weight: 600;
  white-space: nowrap;
}
.pi-alert { cursor: pointer; }
.pi-alert:focus-visible { outline: 2px solid #f59e0b; outline-offset: -2px; }
/* Teintes sévérité Deynao : critical bg-red-50 hover:red-100 ;
   warning bg-orange-50 hover:orange-100 ; info reste transparent. */
.pi-alert.sev-critical { background: #fef2f2; }
.pi-alert.sev-critical:hover { background: #fee2e2; }
.pi-alert.sev-warning { background: #fff7ed; }
.pi-alert.sev-warning:hover { background: #ffedd5; }
.pi-alert.sev-info:hover { background: #f9fafb; }
/* Chip coloré façon ZVe (catégorie × sévérité + system_event). */
.pi-code-chip.c-red { background: #fee2e2; color: #991b1b; border-color: #fecaca; }
.pi-code-chip.c-orange { background: #ffedd5; color: #9a3412; border-color: #fdba74; }
.pi-code-chip.c-blue { background: #dbeafe; color: #1e40af; border-color: #bfdbfe; }
.pi-code-chip.c-green { background: #dcfce7; color: #166534; border-color: #bbf7d0; }
.pi-code-chip.c-gray { background: #f3f4f6; color: #1f2937; border-color: #e5e7eb; }
.pi-alert-chevron { font-size: 1rem; color: #9ca3af; }
.pi-empty { padding: 1.5rem 0; text-align: center; color: #6b7280; }
.pi-empty p { margin: 0; font-size: .875rem; }

/* ---------- Modal « Détails de l'alerte » (vee Deynao) ---------- */
.alrt-overlay {
  position: fixed;
  inset: 0;
  z-index: 1500;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(0, 0, 0, .5);
  backdrop-filter: blur(4px);
}
.alrt-modal {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 56rem;
  max-height: 90vh;
  background: #fff;
  border-radius: .75rem;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, .25);
  overflow: hidden;
}
.alrt-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-shrink: 0;
  padding: 1rem 1.5rem;
  background: linear-gradient(to right, #f97316, #ea580c);
}
.alrt-head-left { display: flex; align-items: center; gap: .75rem; min-width: 0; }
.alrt-head-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  flex-shrink: 0;
  background: rgba(255, 255, 255, .2);
  border-radius: .5rem;
  color: #fff;
  font-size: 1.25rem;
}
.alrt-head-title-row { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; }
.alrt-head-title { margin: 0; font-size: 1.125rem; font-weight: 700; color: #fff; }
.alrt-sev {
  display: inline-flex;
  align-items: center;
  padding: .125rem .5rem;
  border: 1px solid;
  border-radius: 999px;
  font-size: .75rem;
  font-weight: 500;
}
.alrt-sev.s-crit { background: #fee2e2; color: #991b1b; border-color: #fca5a5; }
.alrt-sev.s-warn { background: #ffedd5; color: #9a3412; border-color: #fdba74; }
.alrt-sev.s-info { background: #dbeafe; color: #1e40af; border-color: #93c5fd; }
.alrt-head-sub {
  display: flex;
  align-items: center;
  gap: .375rem;
  margin: .125rem 0 0;
  font-size: .75rem;
  color: #ffedd5;
}
.alrt-head-sub i { font-size: .75rem; flex-shrink: 0; }
.alrt-x {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  flex-shrink: 0;
  border: 0;
  border-radius: .375rem;
  background: transparent;
  color: #fff;
  font-size: 1.25rem;
  cursor: pointer;
  transition: background .15s;
}
.alrt-x:hover { background: rgba(255, 255, 255, .2); }

.alrt-scroll { overflow-y: auto; flex: 1; }
.alrt-body { display: flex; flex-direction: column; gap: 1.25rem; padding: 1.5rem; }

.alrt-sec {
  display: flex;
  align-items: center;
  gap: .5rem;
  margin: 0 0 .75rem;
  font-size: .875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: #1f2937;
}
.alrt-sec-bar { width: .25rem; height: 1.25rem; background: #f97316; border-radius: .25rem; flex-shrink: 0; }

.alrt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; }
.alrt-fld { border: 1px solid #e5e7eb; border-radius: .5rem; background: #fff; }
.alrt-fld.span2 { grid-column: span 2; }
.alrt-fld-label {
  padding: .75rem .75rem 0;
  font-size: .625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: #6b7280;
}
.alrt-fld-value {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: .375rem;
  padding: .25rem .75rem .75rem;
  font-size: .875rem;
  font-weight: 500;
  color: #111827;
  word-break: break-word;
}
.alrt-fld-value.mono, .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.alrt-fld-value.muted-val { color: #9ca3af; }
.alrt-fld-ico { font-size: .875rem; color: #9ca3af; }
.alrt-origin { display: inline-flex; align-items: center; gap: .375rem; }
.alrt-help { color: #9ca3af; font-size: .875rem; cursor: help; }
.alrt-help:hover { color: #6b7280; }
.alrt-sev-inline { display: inline-flex; align-items: center; }
.alrt-freq { display: flex; flex-direction: column; gap: .125rem; }
.alrt-freq strong { font-weight: 600; }
.alrt-freq-sub { font-size: .6875rem; font-weight: 400; color: #6b7280; }

.alrt-pre-wrap { position: relative; }
.alrt-pre {
  margin: 0;
  padding: 1rem 6rem 1rem 1rem;
  background: #111827;
  color: #f3f4f6;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: .75rem;
  line-height: 1.625;
  border-radius: .5rem;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-word;
}
.alrt-copy {
  position: absolute;
  top: .5rem;
  right: .5rem;
  display: inline-flex;
  align-items: center;
  gap: .25rem;
  height: 1.75rem;
  padding: 0 .5rem;
  border: 1px solid #374151;
  border-radius: .375rem;
  background: #1f2937;
  color: #f3f4f6;
  font-size: .75rem;
  cursor: pointer;
  transition: background .15s, color .15s;
}
.alrt-copy:hover { background: #374151; }
.alrt-copy i { font-size: .75rem; }

.alrt-norec {
  display: flex;
  align-items: flex-start;
  gap: .75rem;
  padding: 1rem;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-radius: .5rem;
}
.alrt-norec-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: .25rem;
  background: #ffedd5;
  border-radius: .25rem;
  color: #ea580c;
  font-size: 1rem;
  flex-shrink: 0;
}
.alrt-norec-title { font-weight: 600; color: #7c2d12; margin-bottom: .25rem; font-size: .875rem; }
.alrt-norec-text { font-size: .875rem; color: #9a3412; }

.alrt-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-shrink: 0;
  padding: 1rem 1.5rem;
  background: #f9fafb;
  border-top: 1px solid #e5e7eb;
}
.alrt-source {
  padding: .25rem .625rem;
  background: #f0fdf4;
  color: #15803d;
  border: 1px solid #bbf7d0;
  border-radius: 999px;
  font-size: .75rem;
  font-weight: 500;
  white-space: nowrap;
}
.alrt-foot-actions { display: flex; align-items: center; gap: .5rem; }
.alrt-btn {
  display: inline-flex;
  align-items: center;
  gap: .5rem;
  padding: .375rem .75rem;
  border-radius: .375rem;
  font-size: .875rem;
  font-weight: 500;
  cursor: pointer;
  transition: background .15s, border-color .15s, color .15s;
}
.alrt-btn.outline { background: #fff; border: 1px solid #e5e7eb; color: #374151; }
.alrt-btn.outline:hover { background: #f9fafb; }
.alrt-btn.primary { background: #ea580c; border: 1px solid #ea580c; color: #fff; }
.alrt-btn.primary:hover { background: #c2410c; border-color: #c2410c; }
.alrt-btn i { font-size: .875rem; }

@media (max-width: 640px) {
  .alrt-grid { grid-template-columns: 1fr; }
  .alrt-fld.span2 { grid-column: span 1; }
  .alrt-foot { flex-direction: column; align-items: stretch; }
  .alrt-foot-actions { justify-content: flex-end; }
}
</style>
