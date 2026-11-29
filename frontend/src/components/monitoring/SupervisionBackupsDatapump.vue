<script setup lang="ts">
// A4 — onglet « DataPump » (maquette11_supervision_view4,
// h3 « Exports DataPump », sous-titre « Exports logiques Oracle (schémas, tables) »).
// GAPS documentés (zéro donnée inventée) :
//  1. La maquette capture l'en-tête (h3 + badge « Aucune activité récente » +
//     sous-titre) mais la ligne 89 (>2000 car) est tronquée en session :
//     extraction python impossible (bash restreint aux tâches router ;
//     sous-agents refusés en profondeur). L'état vide du CORPS de carte n'est
//     donc pas capturable → fallback contrat « Aucun export DataPump
//     détecté. » ; complément maquette possible en Phase 2.
//  2. Le collecteur backup.py lit v$rman_backup_job_details (RMAN pur) :
//     aucun input_type DATAPUMP/EXPORT/IMPORT ne peut y figurer → la branche
//     table est défensive (payload actuel toujours vide ici).
//  3. Colonnes = contrat (type, statut, dates, volume) ; Volume = input_gb
//     (cohérent KPI « Volume Produit » du parent) ; output_gb non exposé
//     (colonne unique « Volume » imposée par le contrat).
// Anti-fabrication : données = props.jobs uniquement ; « — » si absente.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  jobs: Array<Record<string, any>>
}>()

/** Types d'entrée DataPump/Export/Import (contrat : DATAPUMP ou EXPORT/IMPORT). */
const DP_TYPES = new Set(['DATAPUMP', 'EXPORT', 'IMPORT'])

/** Jobs DataPump filtrés de jobs[] (input_type DATAPUMP/EXPORT/IMPORT, insensible casse). */
const rows = computed<Array<Record<string, any>>>(() =>
  (props.jobs ?? []).filter((j) =>
    DP_TYPES.has(String(j?.input_type ?? '').trim().toUpperCase())
  )
)

/** Valeur cellule : « — » si absente (règle anti-fabrication). */
function txt(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

/** Volume depuis input_gb (payload en Go arrondi) : KB/MB/GB/TB ; « — » si absent. */
function fmtVol(v: unknown): string {
  if (v == null || String(v).trim() === '') return '—'
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  if (n <= 0) return '0.00 KB'
  if (n < 1) return `${Math.round(n * 1024)} MB`
  if (n < 1024) return `${Math.round(n * 10) / 10} GB`
  return `${Math.round((n / 1024) * 10) / 10} TB`
}

/** Ton du badge de statut (valeur affichée = statut Oracle brut ; aligné frère History). */
function statusTone(v: unknown): string {
  const s = String(v ?? '').trim().toUpperCase()
  if (s === 'FAILED' || s === 'ERROR' || s === 'COMPLETED WITH ERRORS') return 'bt-red'
  if (s === 'COMPLETED') return 'bt-green'
  if (s === 'RUNNING' || s === 'ACTIVE') return 'bt-sky'
  return 'bt-gray'
}
</script>

<template>
  <div class="tab-pane">
    <!-- En-tête maquette (icône package, h3, badge état vide, sous-titre) -->
    <header class="dp-head">
      <div class="dp-icon"><i class="pi pi-package" aria-hidden="true"></i></div>
      <div class="dp-head-text">
        <div class="dp-title-row">
          <h3 class="dp-title">Exports DataPump</h3>
          <span v-if="hasReal && !rows.length" class="dp-badge">Aucune activité récente</span>
        </div>
        <p class="dp-sub">Exports logiques Oracle (schémas, tables)</p>
      </div>
    </header>

    <article class="content-card">
      <!-- Collecte absente : convention frère « Aucune donnée collectée. » -->
      <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

      <!-- Collecte présente, aucun job DataPump (état vide maquette non capturable → fallback contrat) -->
      <div v-else-if="!rows.length" class="muted">Aucun export DataPump détecté.</div>

      <!-- Table : type, statut, dates, volume -->
      <div v-else class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Statut</th>
              <th>Dates</th>
              <th class="num">Volume</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rows" :key="`${txt(r?.session_key)}|${i}`">
              <td class="mono">{{ txt(r?.input_type) }}</td>
              <td><span class="badge" :class="statusTone(r?.status)">{{ txt(r?.status) }}</span></td>
              <td class="mono dates">
                <span>{{ txt(r?.start_time) }}</span>
                <span class="dt-end">{{ txt(r?.end_time) }}</span>
              </td>
              <td class="num mono">{{ fmtVol(r?.input_gb) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées frères) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.muted { color: #6b7280; font-size: .84rem; }

/* En-tête maquette (icône gradient ardoise, h3 à filet, badge gris) */
.dp-head { display: flex; align-items: flex-start; gap: .75rem; margin-bottom: 1rem; }
.dp-icon { flex-shrink: 0; width: 2.5rem; height: 2.5rem; border-radius: .5rem; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #94a3b8, #64748b); color: #fff; }
.dp-icon i { font-size: 1.25rem; }
.dp-head-text { flex: 1; min-width: 0; }
.dp-title-row { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
.dp-title { margin: 0; font-size: 1rem; font-weight: 600; color: #1f2937; border-left: 4px solid #94a3b8; padding-left: .5rem; }
.dp-badge { display: inline-flex; align-items: center; padding: .125rem .5rem; border: 1px solid #d1d5db; border-radius: .25rem; background: #f3f4f6; color: #6b7280; font-size: .625rem; font-weight: 600; white-space: nowrap; }
.dp-sub { margin: .125rem 0 0; font-size: .75rem; color: #6b7280; }

/* Badges de statut (palette partagée frères) */
.badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; background: #fff; border: 1px solid #e5e7eb; color: #374151; }
.badge.bt-red { background: #fee2e2; border-color: transparent; color: #b91c1c; }
.badge.bt-green { background: #dcfce7; border-color: transparent; color: #15803d; }
.badge.bt-sky { background: #e0f2fe; border-color: transparent; color: #0369a1; }
.badge.bt-gray { background: #f3f4f6; border-color: transparent; color: #4b5563; }

/* Table (structure canonique ; en-tête ambre de la page sauvegardes #d97706) */
.table-wrap { overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; font-size: .875rem; }
.data-table th, .data-table td { padding: .75rem 1rem; border-bottom: 1px solid #e5e7eb; text-align: left; vertical-align: top; }
.data-table thead th { background: #fffbeb; border-bottom: 1px solid #fde68a; color: #92400e; font-weight: 500; white-space: nowrap; }
.data-table th.num, .data-table td.num { text-align: right; }
.data-table tbody tr:last-child td { border-bottom: 0; }
.data-table tbody tr:hover { background: #f9fafb; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.dates { display: flex; flex-direction: column; gap: .15rem; }
.dt-end { color: #6b7280; font-size: .78rem; }

@media (max-width: 640px) {
  .dp-title-row { flex-direction: column; align-items: flex-start; gap: .25rem; }
}
</style>
