<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (maquettes 12_supervision_view.htm +
// 12_supervision_view11.htm ; structures identiques vérifiées sur les 5
// captures overview : view, view11, view12-14).
// Sections portées (textes FR verbatim, confirmés par sondes d'existence) :
//  1. Bannière « Diagnostic alertes » — état sain verbatim :
//     « Posture saine — N alerte(s) d'information uniquement sur les H
//     dernières heures. Aucune intervention requise. Aucune alerte critique
//     sur la période. » (N = alertes message_level ≥ 3, H = windowHours).
//  2. Carte « Alertes récentes » (titre confirmé par sonde « Alertes
//     récentes</span> ») — lignes : chip message_type + horodatage
//     DD/MM/YYYY HH:MM:SS + message tronqué + chevron ; attribut title
//     « Cliquer pour voir les détails de cette alerte » (verbatim).
//  3. Carte « Codes observés (Top N) » (sondes « Top 4 » / « Top 6 ») + aide
//     aria-label « Hiérarchie de classification » + sous-titre verbatim
//     « Trié par impact (sévérité × occurrences brutes) » ; lignes title
//     « Filtrer … — N occurrences brutes · N alertes uniques (P%) » et
//     corps « N occ. » (sondes).
//
// GAPS documentés (zéro donnée inventée ; bash refusé + lignes >2000 car →
// sondes d'existence Grep, pattern série10) :
//  1. Élément à droite du titre carte « Alertes récentes » (h3
//     justify-between) non extractible → non rendu ( sondes « Instantané »,
//     « Alerte(s) », « Dernière collecte » négatives ; aucun bouton d'aide
//     sur cette carte — sonde « cursor-help" aria-label » négative ligne 86).
//  2. Chips catégorie (« Autre », « Datafile / Tablespace »…) : la catégorie
//     est calculée par le backend de référence (« source backend ») mais
//     absente du payload alerts (7 champs) → non rendues.
//  3. Clics non portés (détail d'alerte, filtre vers l'Analyse détaillée) :
//     aucun émit ni composant cible dans le contrat A1 → lignes non
//     interactives (attributs title conservés, sans cursor-pointer).
//  4. Clé de regroupement « codes » : la maquette regroupe code+catégorie ;
//     catégorie absente → regroupement par message_type seul (chip maquette
//     « DIAG-LONG » = message_type) → groupes potentiellement uniques.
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
//  9. Plafond de lignes « Alertes récentes » non extractible → toutes les
//     alertes du payload rendues (collecteur borné à 100 lignes).
//  10. Contenu du tooltip d'aide « Hiérarchie de classification » (radix
//      fermé dans les captures) non extractible → bouton conservé avec
//      title/aria-label natifs, sans bulle sur mesure.
// Anti-fabrication : chiffres = alerts uniquement ; « — » si valeur absente ;
// !hasReal → « Aucune donnée collectée. ».
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  alerts: Array<Record<string, any>>
  windowHours: number
}>()

/** Textes FR verbatim maquette série12 + convention fratrie. */
const T = {
  diagTitle: 'Diagnostic alertes',
  recentTitle: 'Alertes récentes',
  codesSub: 'Trié par impact (sévérité × occurrences brutes)',
  rowTitle: 'Cliquer pour voir les détails de cette alerte',
  helpLabel: 'Hiérarchie de classification',
  noData: 'Aucune donnée collectée.',
  none: '—'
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

/** Chip de code : message_type (chip maquette « DIAG-LONG ») ; absent → « — ». */
function codeOf(a: Record<string, any>): string {
  return String(a?.message_type ?? '').trim() || T.none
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

      <!-- 2. Carte « Alertes récentes » (icône horloge orange maquette) -->
      <article class="content-card">
        <div class="pi-card-head">
          <h3 class="pi-card-title">
            <span class="pi-card-title-left">
              <i class="pi pi-clock" aria-hidden="true"></i><span>{{ T.recentTitle }}</span>
            </span>
          </h3>
        </div>
        <div class="pi-card-body">
          <div v-if="alerts.length === 0" class="muted">{{ T.none }}</div>
          <!-- Ordre du payload conservé (collecteur : originating_timestamp DESC) -->
          <div v-else class="pi-list">
            <div v-for="(a, i) in alerts" :key="i" class="pi-alert" :title="T.rowTitle">
              <div class="pi-alert-main">
                <div class="pi-alert-meta">
                  <span class="pi-code-chip">{{ codeOf(a) }}</span>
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
</style>
