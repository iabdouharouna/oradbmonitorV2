<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (maquettes 15_supervision_view.htm + 15_supervision_view11.htm) :
//   1. bannière « Diagnostic du plan d'action » (texte FR verbatim, chiffres = props).
//   2. carte « Synthèse par domaine » : table domaines × priorités + note de pied de tableau.
// Les deux captures ont une structure identique (view11 ajoute un hover-card Radix ouvert —
// état de survol, hors périmètre de ce composant read-only).
// Anti-fabrication : textes = verbatim maquette ; compteurs = items portant les clés
// domain/priority (absentes du collecteur recommendations.py actuel → état « — »).
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { supervisionNavItems } from '@/composables/useSupervisionDetail'

const props = defineProps<{
  /** true si le snapshot recommendations est en status « success ». */
  hasReal: boolean
  /** Payload complet du domaine (note ADVISOR) — tableaux passés séparément (contrat parent). */
  payload: Record<string, any>
  recommendations: Array<Record<string, any>>
  findings: Array<Record<string, any>>
  warnings: Array<Record<string, any>>
}>()

const router = useRouter()

type BucketKey = 'immediate' | 'priority' | 'watch' | 'optimize'

/**
 * Colonnes de priorité (maquette15 verbatim) : pastilles rouge/orange/jaune/bleu,
 * libellés d'en-tête et libellés d'aria (« Action prioritaire », « Surveillance »,
 * « Optimisation » observés ; « Action immédiate » déduit — jamais > 0 dans la capture).
 */
const BUCKETS: Array<{ key: BucketKey; label: string; aria: string; dot: string; color: string }> = [
  { key: 'immediate', label: 'Immédiate', aria: 'Action immédiate', dot: '#ef4444', color: '#dc2626' },
  { key: 'priority', label: 'Prioritaire', aria: 'Action prioritaire', dot: '#f97316', color: '#ea580c' },
  { key: 'watch', label: 'Surveillance', aria: 'Surveillance', dot: '#eab308', color: '#ca8a04' },
  { key: 'optimize', label: 'Optimisation', aria: 'Optimisation', dot: '#3b82f6', color: '#2563eb' }
]

/** Familles de priorités — mêmes regroupements que les KPI du parent (priority || severity). */
const PRIORITY_FAMILIES: Record<BucketKey, string[]> = {
  immediate: ['high', 'critique', 'critical', 'urgent', 'immédiate', 'immediate'],
  priority: ['medium', 'prioritaire', 'priority'],
  watch: ['watch', 'surveillance'],
  optimize: ['low', 'optimisation', 'optimization', 'info']
}

function bucketOf(item: Record<string, any>): BucketKey | null {
  const raw = String(item?.priority ?? item?.severity ?? '').trim().toLowerCase()
  if (!raw) return null
  return (Object.keys(PRIORITY_FAMILIES) as BucketKey[]).find((k) => PRIORITY_FAMILIES[k].includes(raw)) ?? null
}

/** Constats = findings + recommendations + warnings (le total maquette 19 = somme des trois). */
const items = computed<Array<Record<string, any>>>(() => [
  ...props.findings,
  ...props.recommendations,
  ...props.warnings
])

/** Comparaison insensible à la casse/accents d'un domain payload aux ids et libellés de nav. */
function norm(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

/** Les 13 vues de supervision (nav sans « Vue d'ensemble » ni « Recommandations »). */
const DOMAIN_NAV = supervisionNavItems.filter((n) => n.id !== 'overview' && n.id !== 'recommandations')

interface DomainRow {
  domain: string
  icon: string
  route: string
  immediate: number
  priority: number
  watch: number
  optimize: number
  total: number
  /** Rang de la priorité la plus haute présente (0 = immédiate … 4 = aucune). */
  rank: number
  /** Effectif dans cette priorité de tête (tri décroissant). */
  topCount: number
}

/**
 * Lignes du tableau : les 13 domaines, triés par urgentité puis par effectif
 * (maquette : Sauvegardes(3P) > Sécurité(2P) > Capacité(1P) > Surveillance > Optimisation > 0).
 */
const rows = computed<DomainRow[]>(() => {
  const attributed = items.value.filter((i) => String(i?.domain ?? '').trim() !== '')
  return DOMAIN_NAV.map((nav) => {
    const mine = attributed.filter(
      (i) => norm(i.domain) === norm(nav.id) || norm(i.domain) === norm(nav.label)
    )
    const counts: Record<BucketKey, number> = { immediate: 0, priority: 0, watch: 0, optimize: 0 }
    for (const it of mine) {
      const bucket = bucketOf(it)
      if (bucket) counts[bucket] += 1
    }
    const top = BUCKETS.find((c) => counts[c.key] > 0)
    return {
      domain: nav.label,
      icon: nav.icon,
      route: nav.route,
      ...counts,
      total: mine.length,
      rank: top ? BUCKETS.indexOf(top) : BUCKETS.length,
      topCount: top ? counts[top.key] : 0
    }
  }).sort(
    (a, b) =>
      a.rank - b.rank ||
      b.topCount - a.topCount ||
      a.domain.localeCompare(b.domain, 'fr')
  )
})

/** Au moins un constat rattaché à un domaine de supervision (sinon corps de table « — »). */
const hasDomainRows = computed(() => rows.value.some((r) => r.total > 0))

/**
 * Bannière (maquette15 verbatim pour le cas observé « 6 … Sauvegardes ») :
 * total des actions prioritaire(s) + domaine le plus concerné.
 * Variante à 0 : vocabulaire de la maquette (le capture ne fournit que le cas > 0).
 */
const banner = computed(() => {
  const priorityItems = items.value.filter((i) => bucketOf(i) === 'priority')
  const n = priorityItems.length
  if (n === 0) {
    return 'Aucune action prioritaire identifiée. Aucune fenêtre de maintenance à planifier.'
  }
  const byDomain = new Map<string, number>()
  for (const it of priorityItems) {
    const key = String(it?.domain ?? '').trim()
    if (key) byDomain.set(key, (byDomain.get(key) ?? 0) + 1)
  }
  let top = ''
  let topN = 0
  for (const [key, count] of byDomain) {
    if (count > topN) {
      top = key
      topN = count
    }
  }
  const plural = n > 1
  return (
    `${n} action${plural ? 's' : ''} prioritaire${plural ? 's' : ''} identifiée${plural ? 's' : ''}` +
    `${top ? `, principalement sur ${top}` : ''}. À organiser dans une fenêtre de maintenance.`
  )
})

/** Pluriels maquette : « Voir 1 action … » / « Voir 3 actions … », « 1 item » / « 5 items ». */
function actionLabel(n: number): string {
  return `${n} action${n > 1 ? 's' : ''}`
}
function itemLabel(n: number): string {
  return `${n} item${n > 1 ? 's' : ''}`
}
function cellTitle(row: DomainRow, key: BucketKey): string {
  const col = BUCKETS.find((c) => c.key === key)
  return `Voir ${actionLabel(row[key])} « ${col?.aria ?? ''} » de ${row.domain}`
}
function totalTitle(row: DomainRow): string {
  return `Voir tous les ${itemLabel(row.total)} de ${row.domain}`
}
function openDomain(row: DomainRow): void {
  router.push({ name: row.route })
}
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-clipboard" aria-hidden="true"></i>Synthèse par domaine</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <template v-else>
      <!-- Bannière Diagnostic du plan d'action (maquette15 : fond orange-50 + liseré 4px) -->
      <div class="diag-banner">
        <i class="pi pi-clipboard" aria-hidden="true"></i>
        <div class="diag-body">
          <h3 class="diag-title">Diagnostic du plan d'action</h3>
          <p class="diag-text">{{ banner }}</p>
        </div>
      </div>

      <!-- Carte Synthèse par domaine (table domaines × priorités) -->
      <article class="content-card">
        <div class="card-head">
          <h3 :title="payload.note || undefined"><i class="pi pi-clipboard" aria-hidden="true"></i>Synthèse par domaine</h3>
        </div>
        <div class="table-wrap">
          <table class="synth-table">
            <thead>
              <tr>
                <th class="c-dom">Domaine</th>
                <th v-for="col in BUCKETS" :key="col.key" class="c-prio">
                  <span class="prio-head">
                    <span class="prio-dot" :style="{ background: col.dot }"></span>
                    <span class="prio-label">{{ col.label }}</span>
                  </span>
                </th>
                <th
                  class="c-total"
                  title="Nombre total d'items du domaine, toutes catégories confondues. N'exprime pas la priorité."
                >Total</th>
                <th class="c-see">Voir</th>
              </tr>
            </thead>
            <tbody>
              <template v-if="!hasDomainRows">
                <tr>
                  <td class="c-empty" :colspan="BUCKETS.length + 3">—</td>
                </tr>
              </template>
              <template v-else>
                <tr v-for="row in rows" :key="row.domain" :class="{ 'is-zero': row.total === 0 }">
                  <td class="c-dom">
                    <span class="dom-inner">
                      <span class="dom-ico"><i class="pi" :class="row.icon" aria-hidden="true"></i></span>
                      <span class="dom-name">{{ row.domain }}</span>
                    </span>
                  </td>
                  <td v-for="col in BUCKETS" :key="col.key" class="c-num">
                    <span
                      class="num"
                      :class="row[col.key] > 0 ? 'has-value' : 'is-zero'"
                      :style="row[col.key] > 0 ? { color: col.color } : undefined"
                      :title="row[col.key] > 0 ? cellTitle(row, col.key) : undefined"
                    >{{ row[col.key] }}</span>
                  </td>
                  <td class="c-num">
                    <span
                      class="num total"
                      :class="row.total > 0 ? 'has-value' : 'is-zero'"
                      :title="row.total > 0 ? totalTitle(row) : undefined"
                    >{{ row.total }}</span>
                  </td>
                  <td class="c-see">
                    <button
                      type="button"
                      class="see-btn"
                      :title="`Ouvrir l'écran ${row.domain}`"
                      @click="openDomain(row)"
                    >
                      <i class="pi pi-external-link" aria-hidden="true"></i>
                    </button>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
        <p class="synth-note">Un constat partagé par plusieurs vues apparaît dans chaque domaine concerné — la somme par colonne peut donc dépasser le total dédupliqué affiché en haut.</p>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Bannière (maquette15 : bg-orange-50 + border-l-4 orange-300) */
.diag-banner {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 1rem;
  border-radius: 0.5rem;
  background: #fff7ed;
  border-left: 4px solid #fdba74;
  margin: 0 0 1.5rem;
}
.diag-banner > i {
  font-size: 1.25rem;
  color: #ea580c;
  margin-top: 0.125rem;
  flex-shrink: 0;
}
.diag-body { min-width: 0; }
.diag-title {
  margin: 0 0 0.25rem;
  font-size: 0.875rem;
  font-weight: 700;
  color: #7c2d12;
}
.diag-text {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.625;
  color: #9a3412;
}

/* Cartes (classes canoniques du projet) */
.content-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  padding: 1.5rem;
}
.card-head { margin-bottom: 1rem; }
.card-head h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1rem;
  font-weight: 600;
  color: #111827;
}
.card-head h3 i { color: #f97316; }
.muted { color: #6b7280; font-size: 0.85rem; }

/* Table Synthèse par domaine (maquette15) */
.table-wrap { overflow-x: auto; }
.synth-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}
.synth-table thead th {
  padding: 0.5rem 0.25rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: #6b7280;
  text-align: center;
  vertical-align: bottom;
  border-bottom: 1px solid #e5e7eb;
}
.synth-table thead th.c-dom {
  padding: 0.5rem;
  text-align: left;
}
.synth-table thead th.c-prio { width: 5rem; }
.synth-table thead th.c-total { padding: 0.5rem; cursor: help; }
.synth-table thead th.c-see {
  padding: 0.5rem;
  text-align: right;
}
.prio-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}
.prio-dot {
  display: inline-block;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 999px;
}
.prio-label {
  font-size: 0.625rem;
  font-weight: 500;
  color: #4b5563;
}
.synth-table tbody tr {
  border-bottom: 1px solid #f3f4f6;
  transition: background 0.12s;
}
.synth-table tbody tr:hover { background: #f9fafb; }
.synth-table tbody td {
  padding: 0.5rem;
  text-align: center;
  vertical-align: middle;
}
.synth-table tbody td.c-dom { text-align: left; }
.dom-inner {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}
.dom-ico {
  display: inline-flex;
  font-size: 1rem;
  color: #6b7280;
}
.dom-name {
  font-weight: 500;
  color: #1f2937;
  white-space: nowrap;
}
/* Ligne sans constat (maquette15 : icône/nom gris 300/400) */
tr.is-zero .dom-ico { color: #d1d5db; }
tr.is-zero .dom-name { color: #9ca3af; }
.num { font-weight: 500; color: #d1d5db; }
.num.has-value { font-weight: 500; }
.num.total { font-weight: 600; }
.num.total.has-value { color: #1f2937; }
.synth-table tbody td.c-see {
  padding: 0.5rem 0;
  white-space: nowrap;
  text-align: right;
}
.see-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  padding: 0;
  border: 0;
  border-radius: 0.375rem;
  background: transparent;
  color: #ea580c;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.see-btn:hover { background: #fff7ed; color: #9a3412; }
.see-btn:focus-visible { outline: 2px solid #2563eb; outline-offset: 1px; }
tr.is-zero .see-btn { color: #d1d5db; }
tr.is-zero .see-btn:hover { color: #ea580c; }
.synth-table tbody td.c-empty {
  padding: 1rem;
  text-align: center;
  color: #6b7280;
  font-size: 0.85rem;
}
.synth-note {
  margin: 0.75rem 0 0;
  font-size: 0.75rem;
  font-style: italic;
  color: #6b7280;
  line-height: 1.375;
}

@media (max-width: 640px) {
  .synth-table { font-size: 0.8rem; }
  .synth-table thead th.c-prio { width: 3.5rem; }
}
</style>
