<script setup lang="ts">
// A2 — onglet « Historique » (maquette11_supervision_view2,
// h3 « Historique des Sauvegardes », icône calendrier).
// GAPS documentés (zéro donnée inventée) :
//  1. La maquette capture l'onglet à 0 job : en-tête + état vide uniquement,
//     AUCUN <table> ni libellé de colonne → colonnes = clés du payload
//     (session_key, input_type, status, start_time, end_time, elapsed_min,
//     input_gb, output_gb), convention frère SupervisionJobsTimeline
//     (aucun libellé FR vérifiable → aucun libellé inventé).
//  2. Ligne 89 de la maquette (>2000 car) extraite par découpe éditoriale
//     réversible (bash restreint aux tâches router ; sous-agents refusés en
//     profondeur) ; fichier maquette restauré à l'état initial et vérifié
//     (93 lignes, aucun résidu de découpe).
//  3. Chips de filtre maquette (« 0 total », « 0 complètes », « 0 archives »,
//     « 0 incr. ») + bouton « Filtres » non rendus : interactivité hors
//     contrat (props = hasReal + jobs seules) et valeurs input_type des
//     filtres archives/incr. non garanties par le collecteur actuel.
//  4. Encadré maquette « Environnement TEST détecté » + bouton « Voir les
//     commandes RMAN » non rendu : nécessite une prop environnement hors
//     contrat props.
//  5. Mention maquette « 30 derniers jours » non reprise : le collecteur sert
//     les 30 DERNIÈRES EXÉCUTIONS (max_rows=30), pas une fenêtre de 30 jours.
// Anti-fabrication : données = props.jobs uniquement ; « — » si absente ;
// tri start_time décroissant (format payload YYYY-MM-DD HH24:MI:SS, cf.
// collecteur backup.py) ; états vides = textes contrat verbatim.
// Conventions alignées sur les frères (A4 SupervisionBackupsDatapump,
// SupervisionJobsTimeline, SupervisionWaitsHistory) : .tab-pane,
// .content-card, .card-head, .muted, .badge/.bt-*, .data-table ambre #d97706,
// fmtDur/fmtVol, icônes PrimeIcons pi-*.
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
 * Tri chronologique : start_time décroissant (le plus récent en tête).
 * Comparaison lexicale valide pour le format payload ISO-like
 * (YYYY-MM-DD HH24:MI:SS, cf. collecteur backup.py) ; lignes sans date en
 * fin de liste ; départage sur session_key pour un ordre déterministe.
 */
const rows = computed<Array<Record<string, any>>>(() =>
  [...(props.jobs ?? [])].sort((a, b) => {
    const da = dateKey(a?.start_time)
    const db = dateKey(b?.start_time)
    if (da == null && db == null) return tieBreak(a, b)
    if (da == null) return 1
    if (db == null) return -1
    if (da !== db) return db < da ? -1 : 1
    return tieBreak(a, b)
  })
)

function tieBreak(a: Record<string, any>, b: Record<string, any>): number {
  return txt(a?.session_key).localeCompare(txt(b?.session_key))
}

/**
 * Durée (elapsed_min, minutes décimales du payload) : « X min » sous 60 min,
 * sinon « X.X h » (arrondi 0.1, comme le KPI Durée Moyenne du parent) ;
 * « — » si absente ou illisible.
 */
function fmtDur(v: unknown): string {
  if (v == null || String(v).trim() === '') return '—'
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0) return '—'
  if (n < 60) return `${n} min`
  return `${Math.round((n / 60) * 10) / 10} h`
}

/** Volume (input_gb/output_gb en Go arrondi) : KB/MB/GB/TB ; « — » si absent. */
function fmtVol(v: unknown): string {
  if (v == null || String(v).trim() === '') return '—'
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  if (n <= 0) return '0.00 KB'
  if (n < 1) return `${Math.round(n * 1024)} MB`
  if (n < 1024) return `${Math.round(n * 10) / 10} GB`
  return `${Math.round((n / 1024) * 10) / 10} TB`
}

/**
 * Ton du badge de statut (valeur affichée = statut Oracle brut ; mapping UI
 * local) : COMPLETED → vert ; FAILED/ERROR/COMPLETED WITH ERRORS → rouge ;
 * RUNNING/ACTIVE → ciel ; autres → gris.
 */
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
    <article class="content-card">
      <div class="card-head row">
        <h3><i class="pi pi-calendar" aria-hidden="true"></i>Historique des Sauvegardes</h3>
      </div>

      <!-- Collecte absente : convention frère « Aucune donnée collectée. » -->
      <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

      <!-- Collecte présente, aucun job : état vide sobre (contrat) -->
      <div v-else-if="!rows.length" class="muted">Aucune sauvegarde dans l'historique.</div>

      <!-- Table chronologique (tri start_time desc) — colonnes = clés payload -->
      <div v-else class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>session_key</th>
              <th>input_type</th>
              <th>status</th>
              <th>start_time</th>
              <th>end_time</th>
              <th class="num">elapsed_min</th>
              <th class="num">input_gb</th>
              <th class="num">output_gb</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rows" :key="`${txt(r?.session_key)}|${i}`">
              <td class="mono">{{ txt(r?.session_key) }}</td>
              <td class="mono">{{ txt(r?.input_type) }}</td>
              <td><span class="badge" :class="statusTone(r?.status)">{{ txt(r?.status) }}</span></td>
              <td class="mono">{{ txt(r?.start_time) }}</td>
              <td class="mono">{{ txt(r?.end_time) }}</td>
              <td class="num mono">{{ fmtDur(r?.elapsed_min) }}</td>
              <td class="num mono">{{ fmtVol(r?.input_gb) }}</td>
              <td class="num mono">{{ fmtVol(r?.output_gb) }}</td>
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
.card-head { margin-bottom: 1rem; }
.card-head.row { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-start; flex-wrap: wrap; }
.card-head h3 { margin: 0; display: flex; align-items: center; gap: .5rem; font-size: 1.2rem; color: #111827; flex-wrap: wrap; }
/* Icône calendrier (maquette lucide-calendar) — accent ambre page #d97706 */
.card-head h3 i { font-size: 1.05rem; color: #d97706; }
.muted { color: #6b7280; font-size: .84rem; }

/* Badges de statut (palette partagée frères) */
.badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; background: #fff; border: 1px solid #e5e7eb; color: #374151; }
.badge.bt-green { background: #dcfce7; border-color: transparent; color: #15803d; }
.badge.bt-red { background: #fee2e2; border-color: transparent; color: #b91c1c; }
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

@media (max-width: 640px) {
  .card-head.row { flex-direction: column; gap: .5rem; }
}
</style>
