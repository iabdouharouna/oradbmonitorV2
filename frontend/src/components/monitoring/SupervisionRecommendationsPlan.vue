<script setup lang="ts">
import { computed, ref } from 'vue'

// Onglet « Plan d'action » (maquette 15_supervision_view2.htm) :
//   1. États — !hasReal → « Aucune donnée collectée. » ; liste vide →
//      « Aucune recommandation disponible pour le moment. »
//   2. Barre de filtres maquette (type + recherche) — textes FR verbatim.
//   3. Sections par statut (Action immédiate / Action prioritaire / Surveillance /
//      Optimisation) ; cartes triées par priorité (Élevée → Moyenne → Faible),
//      badges statut + priorité, ligne « Source : », « Voir les détails ».
// Données exclusivement issues des props (collecteur recommendations.py) :
//   findings[] {task_name, execution_name, type, impact_type, message, more_info}
//   recommendations[] {task_name, execution_name, type, rank, benefit, benefit_type}
//   warnings[] {metric, code, message}
// Aucune valeur fabriquée (— si absente).
const props = defineProps<{
  hasReal: boolean
  recommendations: Array<Record<string, any>>
  findings: Array<Record<string, any>>
  warnings: Array<Record<string, any>>
}>()

type Status = 'immediate' | 'planned' | 'monitoring' | 'info'
type Pri = 'high' | 'medium' | 'low'
type PlanSource = 'finding' | 'recommendation' | 'warning'

// Textes FR verbatim de la maquette view2.
const T = {
  noData: 'Aucune donnée collectée.',
  noReco: 'Aucune recommandation disponible pour le moment.',
  typesAll: 'Tous les types',
  search: 'Rechercher…',
  total: (n: number) => `${n} items au total`,
  source: 'Source :',
  details: 'Voir les détails',
  status: {
    immediate: 'Action immédiate',
    planned: 'Action prioritaire',
    monitoring: 'Surveillance',
    info: 'Optimisation'
  } as Record<Status, string>,
  priority: { high: 'Élevée', medium: 'Moyenne', low: 'Faible' } as Record<Pri, string>,
  none: '—'
} as const

const STATUS_ORDER: Status[] = ['immediate', 'planned', 'monitoring', 'info']
const STATUS_ICON: Record<Status, string> = {
  immediate: 'pi-exclamation-triangle',
  planned: 'pi-exclamation-circle',
  monitoring: 'pi-eye',
  info: 'pi-info-circle'
}
const PRIO_ORDER: Record<Pri, number> = { high: 0, medium: 1, low: 2 }

// Classification de présentation — règle déterministe sur le champ `type` des
// findings (classes de sévérité Oracle) ; repli par source sinon. Aucune donnée
// externe : les libellés affichés restent ceux de la maquette.
const TYPE_RULES: Record<string, { status: Status; priority: Pri }> = {
  ERROR: { status: 'immediate', priority: 'high' },
  CRITICAL: { status: 'immediate', priority: 'high' },
  HIGH: { status: 'immediate', priority: 'high' },
  WARNING: { status: 'planned', priority: 'medium' },
  MEDIUM: { status: 'planned', priority: 'medium' },
  RECOMMENDATION: { status: 'planned', priority: 'medium' },
  INFORMATION: { status: 'info', priority: 'low' },
  LOW: { status: 'info', priority: 'low' }
}
const SOURCE_FALLBACK: Record<PlanSource, { status: Status; priority: Pri }> = {
  finding: { status: 'monitoring', priority: 'medium' },
  recommendation: { status: 'planned', priority: 'medium' },
  warning: { status: 'planned', priority: 'high' }
}

interface PlanItem {
  id: string
  title: string
  status: Status
  priority: Pri
  src: string
  rank: number | null
  seq: number
  details: Array<{ key: string; value: string }>
}

interface PlanSection {
  key: Status
  label: string
  icon: string
  items: PlanItem[]
}

/** Chaîne normalisée (null/undefined/numéro → texte, sinon trim). */
function str(v: unknown): string {
  if (v == null) return ''
  return typeof v === 'string' ? v.trim() : String(v)
}

/** Ordre de recherche du titre : message d'abord, puis type (recommandations). */
const TITLE_KEYS = ['message', 'more_info', 'type', 'task_name', 'metric']

function buildItem(raw: Record<string, any>, source: PlanSource, seq: number): PlanItem {
  const typeRule = TYPE_RULES[str(raw.type).toUpperCase()]
  const { status, priority } = typeRule ?? SOURCE_FALLBACK[source]

  let title: string = T.none
  let titleKey = ''
  for (const key of TITLE_KEYS) {
    const value = str(raw[key])
    if (value) {
      title = value
      titleKey = key
      break
    }
  }

  // Détails « Voir les détails » : champs props restants (clés brutes, sans copie inventée).
  const details: Array<{ key: string; value: string }> = []
  for (const [key, value] of Object.entries(raw)) {
    if (key === titleKey) continue
    const v = str(value)
    if (v) details.push({ key, value: v })
  }

  const rank = typeof raw.rank === 'number' && Number.isFinite(raw.rank) ? raw.rank : null
  const src = str(raw.task_name) || str(raw.metric)

  return { id: `${source}-${seq}`, title, status, priority, src: src || T.none, rank, seq, details }
}

const all = computed<PlanItem[]>(() => {
  const out: PlanItem[] = []
  let seq = 0
  const push = (rows: Array<Record<string, any>>, source: PlanSource) => {
    for (const row of rows) {
      if (row && typeof row === 'object') out.push(buildItem(row, source, seq++))
    }
  }
  push(props.findings, 'finding')
  push(props.recommendations, 'recommendation')
  push(props.warnings, 'warning')
  return out
})

// Filtres maquette : type (statut) + recherche plein texte sur titre/source.
const fType = ref('')
const q = ref('')

const filtered = computed<PlanItem[]>(() => {
  const needle = q.value.trim().toLowerCase()
  return all.value.filter((item) => {
    if (fType.value && item.status !== fType.value) return false
    if (needle && !`${item.title} ${item.src}`.toLowerCase().includes(needle)) return false
    return true
  })
})

// Sections par statut ; tri interne : priorité (Élevée → Faible), puis rank
// ADVISOR (croissant = plus important), puis ordre d'origine.
const sections = computed<PlanSection[]>(() =>
  STATUS_ORDER.map((key) => ({
    key,
    label: T.status[key],
    icon: STATUS_ICON[key],
    items: filtered.value
      .filter((item) => item.status === key)
      .sort(
        (a, b) =>
          PRIO_ORDER[a.priority] - PRIO_ORDER[b.priority] ||
          (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER) ||
          a.seq - b.seq
      )
  })).filter((section) => section.items.length > 0)
)

const openId = ref<string | null>(null)
function toggle(id: string): void {
  openId.value = openId.value === id ? null : id
}
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="pl-state">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <p>{{ T.noData }}</p>
    </article>

    <!-- État : aucun élément dans les props -->
    <article v-else-if="all.length === 0" class="pl-state">
      <i class="pi pi-inbox" aria-hidden="true"></i>
      <p>{{ T.noReco }}</p>
    </article>

    <div v-else class="pl-wrap">
      <!-- Barre de filtres (maquette view2 : entonnoir + select type + recherche) -->
      <section class="pl-filters">
        <div class="pl-filter-row">
          <i class="pi pi-filter pl-funnel" aria-hidden="true"></i>
          <select v-model="fType" class="pl-select" :aria-label="T.typesAll">
            <option value="">{{ T.typesAll }}</option>
            <option value="immediate">{{ T.status.immediate }}</option>
            <option value="planned">{{ T.status.planned }}</option>
            <option value="monitoring">{{ T.status.monitoring }}</option>
            <option value="info">{{ T.status.info }}</option>
          </select>
          <div class="pl-search">
            <i class="pi pi-search" aria-hidden="true"></i>
            <input
              v-model="q" type="search" class="pl-search-input"
              :placeholder="T.search" :aria-label="T.search"
            />
          </div>
        </div>
        <div class="pl-filter-foot">
          <span>{{ T.total(filtered.length) }}</span>
        </div>
      </section>

      <!-- Sections par statut -->
      <section v-for="sec in sections" :key="sec.key" class="pl-sec">
        <div class="pl-sec-head" :class="sec.key">
          <i class="pi" :class="sec.icon" aria-hidden="true"></i>
          <span class="pl-sec-label">{{ sec.label }}</span>
          <span class="pl-sec-count" :class="sec.key">{{ sec.items.length }}</span>
        </div>

        <div class="pl-sec-body">
          <article
            v-for="item in sec.items" :key="item.id"
            class="pl-card" :class="item.status"
          >
            <div
              class="pl-card-main" role="button" tabindex="0"
              :aria-expanded="openId === item.id"
              @click="toggle(item.id)"
              @keydown.enter.prevent="toggle(item.id)"
              @keydown.space.prevent="toggle(item.id)"
            >
              <i class="pi pl-card-ico" :class="sec.icon" aria-hidden="true"></i>

              <div class="pl-card-body">
                <div class="pl-badges">
                  <span class="pl-badge" :class="item.status">{{ T.status[item.status] }}</span>
                  <span class="pl-pri" :class="item.priority">{{ T.priority[item.priority] }}</span>
                </div>
                <h4 class="pl-title">{{ item.title }}</h4>
                <div class="pl-source">
                  <span class="pl-source-label">{{ T.source }}</span>
                  <span class="pl-source-value">{{ item.src }}</span>
                </div>
              </div>

              <span class="pl-toggle">
                <span>{{ T.details }}</span>
                <i
                  class="pi pi-chevron-down pl-chev"
                  :class="{ open: openId === item.id }" aria-hidden="true"
                ></i>
              </span>
            </div>

            <div v-if="openId === item.id && item.details.length" class="pl-details">
              <div v-for="d in item.details" :key="d.key" class="pl-detail">
                <span>{{ d.key }}</span>
                <strong>{{ d.value }}</strong>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* États vides */
.pl-state{display:flex;align-items:center;gap:.6rem;padding:1.15rem 1.25rem;background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);color:#6b7280;font-size:.875rem}
.pl-state i{color:#9ca3af;font-size:1rem}
.pl-state p{margin:0}

.pl-wrap{display:flex;flex-direction:column;gap:.75rem}

/* Barre de filtres (maquette : carte + entonnoir + selects + recherche + compteur) */
.pl-filters{background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 1px 3px rgba(15,23,42,.06);padding:1rem}
.pl-filter-row{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem}
.pl-funnel{color:#9ca3af;font-size:.9rem}
.pl-select{appearance:auto;font-family:inherit;font-size:.75rem;color:#374151;background:#fff;border:1px solid #e5e7eb;border-radius:.25rem;padding:.25rem .5rem;cursor:pointer}
.pl-select:focus{outline:2px solid #fed7aa;outline-offset:1px}
.pl-search{position:relative;margin-left:auto;display:flex;align-items:center}
.pl-search>i{position:absolute;left:.5rem;top:50%;transform:translateY(-50%);color:#9ca3af;font-size:.7rem;pointer-events:none}
.pl-search-input{height:1.75rem;width:11rem;padding:.25rem .5rem .25rem 1.6rem;font-family:inherit;font-size:.75rem;color:#111827;background:#fff;border:1px solid #d1d5db;border-radius:.375rem;box-shadow:0 1px 2px rgba(15,23,42,.04) inset}
.pl-search-input::placeholder{color:#9ca3af}
.pl-search-input:focus{outline:none;border-color:#3b82f6;box-shadow:0 0 0 2px rgba(59,130,246,.3)}
.pl-filter-foot{display:flex;align-items:center;justify-content:space-between;margin-top:.75rem;padding-top:.75rem;border-top:1px solid #f3f4f6;font-size:.75rem;color:#6b7280}

/* Sections par statut */
.pl-sec{display:flex;flex-direction:column;gap:.6rem}
.pl-sec-head{display:flex;align-items:center;gap:.5rem;padding:.55rem .85rem;border:1px solid;border-radius:.5rem;font-size:.8rem;font-weight:600}
.pl-sec-head>i{font-size:.9rem}
.pl-sec-label{min-width:0}
.pl-sec-count{margin-left:auto;display:inline-flex;align-items:center;justify-content:center;min-width:1.4rem;padding:.1rem .45rem;border:1px solid rgba(255,255,255,.8);background:rgba(255,255,255,.75);border-radius:.375rem;font-size:.7rem;font-weight:600}
.pl-sec-head.immediate{background:#fef2f2;border-color:#fecaca;color:#991b1b}
.pl-sec-head.planned{background:#fff7ed;border-color:#fed7aa;color:#9a3412}
.pl-sec-head.monitoring{background:#fefce8;border-color:#fde047;color:#854d0e}
.pl-sec-head.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}
.pl-sec-count.immediate{color:#b91c1c}
.pl-sec-count.planned{color:#c2410c}
.pl-sec-count.monitoring{color:#a16207}
.pl-sec-count.info{color:#1d4ed8}

.pl-sec-body{display:flex;flex-direction:column;gap:.6rem}

/* Carte d'élément (maquette : border-2 coloré + badge + titre + Source + Voir les détails) */
.pl-card{border:1px solid;border-radius:.5rem;box-shadow:0 1px 2px rgba(15,23,42,.05);transition:box-shadow .15s ease}
.pl-card:hover{box-shadow:0 4px 10px rgba(15,23,42,.08)}
.pl-card.immediate{background:#fef2f2;border-color:#fecaca}
.pl-card.planned{background:#fff7ed;border-color:#fed7aa}
.pl-card.monitoring{background:#fefce8;border-color:#fde047}
.pl-card.info{background:#eff6ff;border-color:#bfdbfe}

.pl-card-main{display:flex;align-items:flex-start;gap:.75rem;padding:.75rem 1rem;cursor:pointer}
.pl-card-main:focus-visible{outline:2px solid #2563eb;outline-offset:-2px;border-radius:.5rem}
.pl-card-ico{flex-shrink:0;font-size:1rem;margin-top:.15rem}
.pl-card.immediate .pl-card-ico{color:#b91c1c}
.pl-card.planned .pl-card-ico{color:#c2410c}
.pl-card.monitoring .pl-card-ico{color:#a16207}
.pl-card.info .pl-card-ico{color:#1d4ed8}

.pl-card-body{flex:1;min-width:0}
.pl-badges{display:flex;align-items:center;flex-wrap:wrap;gap:.5rem;margin-bottom:.25rem}
.pl-badge{display:inline-flex;align-items:center;padding:.15rem .5rem;border:1px solid;border-radius:.25rem;font-size:.72rem;font-weight:600;white-space:nowrap}
.pl-badge.immediate{background:#fee2e2;border-color:#fecaca;color:#b91c1c}
.pl-badge.planned{background:#ffedd5;border-color:#fed7aa;color:#c2410c}
.pl-badge.monitoring{background:#fef9c3;border-color:#fde047;color:#a16207}
.pl-badge.info{background:#dbeafe;border-color:#bfdbfe;color:#1d4ed8}

.pl-pri{display:inline-flex;align-items:center;padding:.15rem .5rem;border:1px solid;border-radius:.25rem;font-size:.72rem;font-weight:600;white-space:nowrap}
.pl-pri.high{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
.pl-pri.medium{background:#fffbeb;border-color:#fde68a;color:#a16207}
.pl-pri.low{background:#f8fafc;border-color:#e2e8f0;color:#475569}

.pl-title{margin:0;font-size:.875rem;font-weight:600;line-height:1.35;color:#111827;word-break:break-word}
.pl-card.immediate .pl-title{color:#b91c1c}
.pl-card.planned .pl-title{color:#c2410c}
.pl-card.monitoring .pl-title{color:#a16207}
.pl-card.info .pl-title{color:#1d4ed8}

.pl-source{display:flex;align-items:center;flex-wrap:wrap;gap:.3rem;margin-top:.25rem;font-size:.75rem;color:#6b7280}
.pl-source-label{color:#6b7280}
.pl-source-value{color:#c2410c;font-weight:500;word-break:break-word}

.pl-toggle{display:inline-flex;align-items:center;gap:.3rem;flex-shrink:0;margin-top:.15rem;font-size:.75rem;color:#6b7280;white-space:nowrap}
.pl-card-main:hover .pl-toggle{color:#ea580c}
.pl-chev{font-size:.65rem;transition:transform .15s ease}
.pl-chev.open{transform:rotate(180deg)}

/* Détails dépliés (clés brutes du payload, aucune copie inventée) */
.pl-details{display:flex;flex-direction:column;gap:.3rem;padding:0 1rem .75rem 2.5rem}
.pl-detail{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;padding:.3rem .5rem;background:rgba(255,255,255,.75);border:1px solid rgba(15,23,42,.06);border-radius:.375rem;font-size:.72rem}
.pl-detail span{color:#6b7280;flex-shrink:0}
.pl-detail strong{color:#111827;font-weight:600;text-align:right;word-break:break-word}

@media (max-width:640px){
  .pl-search{margin-left:0;width:100%}
  .pl-search-input{width:100%}
  .pl-card-main{flex-wrap:wrap}
  .pl-toggle{width:100%;justify-content:flex-end}
  .pl-details{padding-left:1rem}
}
</style>
