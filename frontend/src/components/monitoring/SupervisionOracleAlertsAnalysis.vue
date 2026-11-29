<script setup lang="ts">
// A2 — onglet « Analyse détaillée » (maquette12_supervision_view2,
// p « Analyse détaillée des alertes » / sous-titre « Analyse approfondie par
// code Oracle, sous-catégorie, sévérité et timeline » — verbatim ligne 86).
// Blocs d'analyse dérivés de alerts (chiffres = alerts uniquement) :
//  1. Répartition par message_level — Critiques (message_level ≤ 1, règle KPI
//     parent), Avertissements (= 2, barème warnings), Info (≥ 3) et
//     « Non classé » si niveau absent/non numérique (ligne affichée seulement
//     si count > 0).
//  2. Codes ORA fréquents — extraction ORA-\d{4,5} dans message_text, une
//     occurrence par alerte (textes dupliqués non pondérés), tri décroissant.
//  3. Répartition horaire — regroupement par heure (HH) de
//     originating_timestamp, tri chronologique (libellé verbatim view5).
//
// GAPS documentés (zéro donnée inventée) :
//  1. Fin de la barre de synthèse (ligne 86) et contenu de l'encadré vert
//     (ligne 104) au-delà des ~2000 premiers caractères : extraction impossible
//     (troncature Read/Grep ; bash restreint aux tâches router ; sous-agents
//     refusés en profondeur) → non repris plutôt qu'inventés.
//  2. La maquette view2 affiche la liste des cartes d'alertes groupées
//     (badges catégorie « Autre »/« Datafile / Tablespace », échantillon
//     « Échantillon · groupe 620 occ. ») ; le contrat A2 borne le contenu aux
//     3 blocs d'analyse → liste non reprise (scope A1) ; ces clés sont de plus
//     absentes du payload alerts.
//  3. « Étendue : 8h » non reprise : window_hours absent des props A2 et
//     règle « chiffres = alerts ».
//  4. Titres des blocs 1 et 2 composés à partir de fragments verbatim série12
//     (view5 « Répartition quotidienne par niveau de sévérité », « …erreurs
//     les plus fréquentes » ; hero parent « codes ORA ») faute de titre de
//     bloc lisible dans view2 ; bloc 3 = « Répartition horaire » verbatim
//     (view5 h5).
// Anti-fabrication : données = alerts uniquement ; « — » si bloc vide ;
// !hasReal → « Aucune donnée collectée. » ; alerts vide → état vide sobre.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  alerts: Array<Record<string, any>>
}>()

/** Textes FR verbatim maquette série12 + convention frère. */
const T = {
  title: 'Analyse détaillée des alertes',
  sub: 'Analyse approfondie par code Oracle, sous-catégorie, sévérité et timeline',
  noData: 'Aucune donnée collectée.',
  sevTitle: 'Répartition par niveau de sévérité',
  codesTitle: 'Codes ORA fréquents',
  hourTitle: 'Répartition horaire',
  none: '—'
} as const

const total = computed(() => props.alerts.length)

/** Alertes uniques = message_text distincts (regroupement maquette). */
const uniqueCount = computed(() => {
  const seen = new Set<string>()
  for (const a of props.alerts) seen.add(String(a?.message_text || ''))
  return seen.size
})

/** « N alertes uniques affichées » (verbatim maquette, pluriel adapté). */
const uniqueLabel = computed(() => {
  const n = uniqueCount.value
  return `${n} alerte${n > 1 ? 's' : ''} unique${n > 1 ? 's' : ''} affichée${n > 1 ? 's' : ''}`
})

/** « N occurrences brutes » (verbatim maquette, pluriel adapté). */
const totalLabel = computed(() => {
  const n = total.value
  return `${n} occurrence${n > 1 ? 's' : ''} brute${n > 1 ? 's' : ''}`
})

type SevKey = 'crit' | 'warn' | 'info' | 'none'

interface SevRow {
  key: SevKey
  label: string
  count: number
  share: number
}

/** Répartition par message_level (règles de seuil = parent KPI/score). */
const severities = computed<SevRow[]>(() => {
  const counts: Record<SevKey, number> = { crit: 0, warn: 0, info: 0, none: 0 }
  for (const a of props.alerts) {
    const raw = a?.message_level
    let n: number | null = null
    if (typeof raw === 'number' && Number.isFinite(raw)) n = raw
    else if (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw))) n = Number(raw)
    if (n == null) counts.none++
    else if (n <= 1) counts.crit++
    else if (n === 2) counts.warn++
    else counts.info++
  }
  const denom = total.value || 1
  const defs: Array<{ key: SevKey; label: string }> = [
    { key: 'crit', label: 'Critiques' },
    { key: 'warn', label: 'Avertissements' },
    { key: 'info', label: 'Info' },
    { key: 'none', label: 'Non classé' }
  ]
  return defs
    .map((d) => ({ ...d, count: counts[d.key], share: Math.round((counts[d.key] / denom) * 100) }))
    .filter((r) => r.count > 0)
})

interface CodeRow {
  code: string
  count: number
}

/** Codes ORA fréquents : ORA-\d{4,5} dans message_text, 1 comptage/alerte. */
const oraCodes = computed<CodeRow[]>(() => {
  const byCode = new Map<string, number>()
  const re = /ORA-\d{4,5}/g
  for (const a of props.alerts) {
    const text = String(a?.message_text ?? '')
    const found = new Set<string>()
    re.lastIndex = 0
    let m: RegExpExecArray | null = re.exec(text)
    while (m != null) {
      found.add(m[0])
      m = re.exec(text)
    }
    for (const code of found) byCode.set(code, (byCode.get(code) ?? 0) + 1)
  }
  return [...byCode.entries()]
    .map(([code, count]) => ({ code, count }))
    .sort((x, y) => y.count - x.count || x.code.localeCompare(y.code))
})

const maxCode = computed(() => oraCodes.value.reduce((mx, r) => Math.max(mx, r.count), 0))

interface HourRow {
  hour: number
  label: string
  count: number
}

/** Regroupement par heure de originating_timestamp (horodatage invalide ignoré). */
const hours = computed<HourRow[]>(() => {
  const byHour = new Map<number, number>()
  for (const a of props.alerts) {
    const ts = Date.parse(String(a?.originating_timestamp || '').replace(' ', 'T'))
    if (!Number.isFinite(ts)) continue
    const h = new Date(ts).getHours()
    byHour.set(h, (byHour.get(h) ?? 0) + 1)
  }
  return [...byHour.entries()]
    .sort((x, y) => x[0] - y[0])
    .map(([hour, count]) => ({ hour, label: `${String(hour).padStart(2, '0')}h`, count }))
})

const maxHour = computed(() => hours.value.reduce((mx, r) => Math.max(mx, r.count), 0))

/** Largeur de barre en % du maximum du bloc (max nul → 0). */
function barWidth(count: number, max: number): string {
  return max > 0 ? `${Math.round((count / max) * 100)}%` : '0%'
}
</script>

<template>
  <div class="tab-pane">
    <!-- En-tête maquette view2 (verbatim) -->
    <header class="pi-head">
      <div class="pi-icon"><i class="pi pi-chart-bar" aria-hidden="true"></i></div>
      <div class="pi-head-text">
        <h2 class="pi-title">{{ T.title }}</h2>
        <p class="pi-sub">{{ T.sub }}</p>
      </div>
    </header>

    <article class="content-card">
      <!-- Collecte absente : convention frère « Aucune donnée collectée. » -->
      <div v-if="!hasReal" class="muted">{{ T.noData }}</div>

      <template v-else>
        <!-- Barre de synthèse (verbatim maquette, comptages = alerts) -->
        <div class="pi-summary">
          <strong>{{ uniqueLabel }}</strong>
          <template v-if="total > 0">
            <span class="pi-dot" aria-hidden="true">·</span>
            <span class="pi-total">{{ totalLabel }}</span>
          </template>
        </div>

        <!-- État vide sobre : synthèse seule, aucun bloc fabriqué -->
        <template v-if="total > 0">
          <!-- 1. Répartition par message_level -->
          <section class="pi-block">
            <h3 class="pi-block-title">
              <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>{{ T.sevTitle }}
            </h3>
            <div class="pi-rows">
              <div v-for="r in severities" :key="r.key" class="pi-row">
                <div class="pi-row-top">
                  <span class="pi-row-label">{{ r.label }}</span>
                  <span class="pi-row-count" :class="`t-${r.key}`">{{ r.count }} · {{ r.share }}%</span>
                </div>
                <div class="pi-bar">
                  <span
                    class="pi-bar-fill" :class="`t-${r.key}`"
                    :style="{ width: (r.count / total) * 100 + '%' }"
                  ></span>
                </div>
              </div>
            </div>
          </section>

          <!-- 2. Codes ORA fréquents -->
          <section class="pi-block">
            <h3 class="pi-block-title">
              <i class="pi pi-tags" aria-hidden="true"></i>{{ T.codesTitle }}
            </h3>
            <div v-if="oraCodes.length === 0" class="muted">{{ T.none }}</div>
            <div v-else class="pi-rows">
              <div v-for="r in oraCodes" :key="r.code" class="pi-row">
                <div class="pi-row-top">
                  <span class="pi-code">{{ r.code }}</span>
                  <span class="pi-row-count t-code">{{ r.count }}</span>
                </div>
                <div class="pi-bar">
                  <span class="pi-bar-fill t-code" :style="{ width: barWidth(r.count, maxCode) }"></span>
                </div>
              </div>
            </div>
          </section>

          <!-- 3. Répartition horaire (timeline) -->
          <section class="pi-block">
            <h3 class="pi-block-title">
              <i class="pi pi-clock" aria-hidden="true"></i>{{ T.hourTitle }}
            </h3>
            <div v-if="hours.length === 0" class="muted">{{ T.none }}</div>
            <div v-else class="pi-rows">
              <div v-for="r in hours" :key="r.hour" class="pi-row">
                <div class="pi-row-top">
                  <span class="pi-row-label">{{ r.label }}</span>
                  <span class="pi-row-count t-hour">{{ r.count }}</span>
                </div>
                <div class="pi-bar">
                  <span class="pi-bar-fill t-hour" :style="{ width: barWidth(r.count, maxHour) }"></span>
                </div>
              </div>
            </div>
          </section>
        </template>
      </template>
    </article>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées frères) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.muted { color: #6b7280; font-size: .84rem; }

/* En-tête maquette view2 (icône rouge page alertes #dc2626) */
.pi-head { display: flex; align-items: flex-start; gap: .75rem; margin-bottom: 1rem; }
.pi-icon { flex-shrink: 0; width: 2.5rem; height: 2.5rem; border-radius: .5rem; display: flex; align-items: center; justify-content: center; background: #fef2f2; border: 1px solid #fecaca; color: #dc2626; }
.pi-icon i { font-size: 1.25rem; }
.pi-head-text { flex: 1; min-width: 0; }
.pi-title { margin: 0; font-size: 1.125rem; font-weight: 600; color: #111827; }
.pi-sub { margin: .25rem 0 0; font-size: .8rem; color: #6b7280; }

/* Barre de synthèse (maquette : « 12 alertes uniques affichées · … ») */
.pi-summary { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; padding-bottom: .875rem; border-bottom: 1px solid #f3f4f6; margin-bottom: 1rem; }
.pi-summary strong { font-size: .8rem; font-weight: 600; color: #111827; }
.pi-dot { color: #9ca3af; font-size: .8rem; }
.pi-total { color: #6b7280; font-size: .8rem; }

/* Blocs d'analyse */
.pi-block + .pi-block { margin-top: 1.25rem; }
.pi-block-title { display: flex; align-items: center; gap: .5rem; margin: 0 0 .75rem; font-size: .95rem; font-weight: 600; color: #111827; }
.pi-block-title i { color: #dc2626; font-size: .95rem; }
.pi-rows { display: flex; flex-direction: column; gap: .625rem; }
.pi-row { display: flex; flex-direction: column; gap: .3rem; }
.pi-row-top { display: flex; align-items: baseline; justify-content: space-between; gap: .75rem; }
.pi-row-label { font-size: .84rem; font-weight: 500; color: #374151; }
.pi-code { display: inline-flex; align-items: center; padding: .1rem .5rem; border: 1px solid #bfdbfe; border-radius: .375rem; background: #dbeafe; color: #1e40af; font-size: .78rem; font-weight: 600; }
.pi-row-count { font-size: .8rem; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.pi-row-count.t-crit { color: #dc2626; }
.pi-row-count.t-warn { color: #b45309; }
.pi-row-count.t-info { color: #2563eb; }
.pi-row-count.t-none { color: #6b7280; }
.pi-row-count.t-code { color: #1e40af; }
.pi-row-count.t-hour { color: #dc2626; }

/* Barres (Tailwind → CSS) */
.pi-bar { height: .5rem; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 999px; overflow: hidden; }
.pi-bar-fill { display: block; height: 100%; border-radius: 999px; transition: width .2s ease; }
.pi-bar-fill.t-crit { background: #dc2626; }
.pi-bar-fill.t-warn { background: #d97706; }
.pi-bar-fill.t-info { background: #2563eb; }
.pi-bar-fill.t-none { background: #9ca3af; }
.pi-bar-fill.t-code { background: #2563eb; }
.pi-bar-fill.t-hour { background: #dc2626; }

@media (max-width: 640px) {
  .pi-row-top { flex-wrap: wrap; }
}
</style>
