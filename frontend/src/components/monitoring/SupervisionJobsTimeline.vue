<script setup lang="ts">
// A2 — onglet « Chronologie » (maquette08_supervision_view2,
// title « Historique des exécutions et tendances »).
// GAPS documentés (zéro donnée inventée) :
//  1. Le payload jobs[] est un instantané (colonnes last_start_date /
//     next_run_date au format YYYY-MM-DD HH24:MI:SS, voir collecteur jobs.py) :
//     AUCUNE série temporelle d'exécutions n'est collectée → aucun graphe
//     d'évolution possible. Le contrat demande la présentation chronologique
//     la plus proche : tri par last_start_date décroissant, états bruts, et
//     tendances DÉRIVÉES (failure_ratio = failure_count / run_count ; late =
//     next_run_date passé) — calculs locaux sur props, jamais fabriqués.
//  2. Maquette : le panneau capturé n'expose ni <table>, ni <svg>/<canvas>, ni
//     libellé de colonne, ni date/heure — seulement des fragments d'état vide
//     (« Aucun job … », « Aucune … ») dont la phrase complète n'est pas
//     extractible en session (ligne >2000 car ; extraction bash indisponible).
//     État vide repris avec la convention frère « Aucune donnée collectée. » ;
//     complément bundle possible en Phase 2 si l'orchestrateur expose les
//     textes i18n jobs.
//  3. En-têtes de colonnes = clés du payload (aucun libellé FR vérifiable dans
//     la maquette → aucun libellé inventé).
//  4. États bruts Oracle (state : DISABLED/SCHEDULED/RUNNING/COMPLETED/FAILED/
//     BROKEN) affichés tels quels ; le ton du badge est une mapping UI local.
// Anti-fabrication : données = props uniquement ; « — » si absente.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  jobs: Array<Record<string, any>>
}>()

/** Chaîne de date du payload (YYYY-MM-DD HH:MM:SS) ou null si absente. */
function dateKey(v: unknown): string | null {
  if (v == null) return null
  const s = String(v).trim()
  return s === '' ? null : s
}

/** Valeur cellule : « — » si absente (règle anti-fabrication). */
function txt(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

/**
 * Tri chronologique : last_start_date décroissant (le plus récent en tête),
 * lignes sans date en fin de liste, départage alphabétique sur job_name
 * pour un ordre déterministe.
 */
const rows = computed<Array<Record<string, any>>>(() =>
  [...(props.jobs ?? [])].sort((a, b) => {
    const da = dateKey(a?.last_start_date)
    const db = dateKey(b?.last_start_date)
    if (da == null && db == null) return tieBreak(a, b)
    if (da == null) return 1
    if (db == null) return -1
    if (da !== db) return db < da ? -1 : 1
    return tieBreak(a, b)
  })
)

function tieBreak(a: Record<string, any>, b: Record<string, any>): number {
  return txt(a?.job_name).localeCompare(txt(b?.job_name))
}

/** Tendance dérivée : part d'échecs = failure_count / run_count (« — » si non calculable). */
function failureRatio(row: Record<string, any>): string {
  const runs = Number(row?.run_count)
  const fails = Number(row?.failure_count)
  if (!Number.isFinite(runs) || runs <= 0 || !Number.isFinite(fails) || fails < 0) return '—'
  return `${Math.round((fails / runs) * 100)}%`
}

/**
 * Tendance dérivée : next_run_date déjà passé → retard (« true »/« false »,
 * « — » si date absente ou illisible). Format payload sans fuseau : parsing
 * local, approximation documentée.
 */
function lateFlag(row: Record<string, any>): string {
  const s = dateKey(row?.next_run_date)
  if (s == null) return '—'
  const t = new Date(s.replace(' ', 'T'))
  if (Number.isNaN(t.getTime())) return '—'
  return String(t.getTime() < Date.now())
}

/** Ton du badge d'état (mapping UI local ; la valeur affichée reste le state Oracle brut). */
function stateTone(state: unknown): string {
  const s = String(state ?? '').trim().toUpperCase()
  if (s === 'FAILED' || s === 'BROKEN') return 'bt-red'
  if (s === 'RUNNING' || s === 'COMPLETED') return 'bt-green'
  if (s === 'SCHEDULED') return 'bt-sky'
  return 'bt-gray'
}
</script>

<template>
  <div class="tab-pane">
    <!-- (a) Collecte absente : carte minimale (convention A1/A2) -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-history" aria-hidden="true"></i>Historique des exécutions et tendances</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <!-- (b) Collecte présente : chronologie (tri last_start_date desc) -->
    <article v-else class="content-card">
      <div class="card-head row">
        <h3><i class="pi pi-history" aria-hidden="true"></i>Historique des exécutions et tendances</h3>
      </div>

      <div v-if="!rows.length" class="muted">Aucune donnée collectée.</div>

      <div v-else class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>job_name</th>
              <th>owner</th>
              <th>job_type</th>
              <th>enabled</th>
              <th>state</th>
              <th>last_start_date</th>
              <th>next_run_date</th>
              <th class="num">run_count</th>
              <th class="num">failure_count</th>
              <th class="num">failure_ratio</th>
              <th class="num">late</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rows" :key="`${txt(r?.owner)}|${txt(r?.job_name)}|${i}`">
              <td class="mono job-name">{{ txt(r?.job_name) }}</td>
              <td class="mono">{{ txt(r?.owner) }}</td>
              <td class="mono">{{ txt(r?.job_type) }}</td>
              <td class="mono">{{ txt(r?.enabled) }}</td>
              <td><span class="badge" :class="stateTone(r?.state)">{{ txt(r?.state) }}</span></td>
              <td class="mono">{{ txt(r?.last_start_date) }}</td>
              <td class="mono">{{ txt(r?.next_run_date) }}</td>
              <td class="num mono">{{ txt(r?.run_count) }}</td>
              <td class="num mono">{{ txt(r?.failure_count) }}</td>
              <td class="num mono">{{ failureRatio(r) }}</td>
              <td class="num mono">{{ lateFlag(r) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées A1/A2/A3) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.card-head { margin-bottom: 1rem; }
.card-head.row { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-start; flex-wrap: wrap; }
.card-head h3 { margin: 0; display: flex; align-items: center; gap: .5rem; font-size: 1.2rem; color: #111827; flex-wrap: wrap; }
/* Accent onglet (page jobs : orange #ea580c) */
.card-head h3 i { font-size: 1.05rem; color: #ea580c; }
.muted { color: #6b7280; font-size: .84rem; }

/* Badges d'état (palette partagée A1/A2/A3) */
.badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; background: #fff; border: 1px solid #e5e7eb; color: #374151; }
.badge.bt-red { background: #fee2e2; border-color: transparent; color: #b91c1c; }
.badge.bt-green { background: #dcfce7; border-color: transparent; color: #15803d; }
.badge.bt-sky { background: #e0f2fe; border-color: transparent; color: #0369a1; }
.badge.bt-gray { background: #f3f4f6; border-color: transparent; color: #4b5563; }

/* Table (structure canonique : en-tête orange, mono, séparateurs) */
.table-wrap { overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; font-size: .875rem; }
.data-table th, .data-table td { padding: .75rem 1rem; border-bottom: 1px solid #e5e7eb; text-align: left; vertical-align: top; }
.data-table thead th { background: #fff7ed; border-bottom: 1px solid #fed7aa; color: #7c2d12; font-weight: 500; white-space: nowrap; }
.data-table th.num, .data-table td.num { text-align: right; }
.data-table tbody tr:last-child td { border-bottom: 0; }
.data-table tbody tr:hover { background: #f9fafb; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.job-name { font-weight: 500; color: #111827; }

@media (max-width: 640px) {
  .card-head.row { flex-direction: column; gap: .5rem; }
}
</style>
