<script setup lang="ts">
// A3 — onglet « Historique » (maquette06_supervision_view3).
// GAPS documentés (zéro donnée inventée) :
//  1. Le payload est un CUMULÉ depuis le démarrage (pas de séries temporelles) :
//     la maquette vue3 est déjà un tableau cumulé (pas de graphe d'évolution) —
//     aucune courbe temporelle n'est donc fabriquée.
//  2. « sur 58 distincts » (nb total d'événements distincts) absent du payload
//     → clause omise du Résumé (composé uniquement avec les données dispo).
//  3. Descriptions d'événements : textes FR statiques de la maquette (verbatim),
//     renseignés seulement pour les événements documentés — la maquette laisse
//     les autres vides, donc aucune description inventée.
// Anti-fabrication : données = props uniquement ; « — » si absente ;
// libellés de classe = traduction statique maquette (fallback : nom Oracle brut).
// Conventions alignées sur A1 (SupervisionWaitsOverview) : .badge/.bt-*, .note,
// .head-side, .astuce, fmtDur/fmtMs/fmtCount.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  topEvents: Array<{ event: string; wait_class: string; total_waits: number; time_waited_s: number; avg_wait_ms: number }>
  waitClasses: Array<{ wait_class: string; time_waited_s: number; total_waits: number }>
  totalWaitS: number
  pct: (v: number) => number
}>()

/** Lignes triées par temps d'attente décroissant (dominant en tête). */
const rows = computed(() =>
  [...props.topEvents].sort((a, b) => b.time_waited_s - a.time_waited_s)
)
const dominant = computed(() => rows.value[0] ?? null)
/** « classes actives » du Résumé : classes non-idle avec temps d'attente > 0. */
const activeClassCount = computed(
  () => props.waitClasses.filter((c) => c.time_waited_s > 0).length
)
const dominantPct = computed(() =>
  dominant.value != null ? Math.round(props.pct(dominant.value.time_waited_s)) : 0
)

interface ClassInfo {
  /** Libellé FR de la maquette (fallback : nom Oracle brut). */
  label: string
  /** Pastille de badge (palette partagée A1 + bt-orange-sys view3). */
  tone: string
}

// Libellés FR des classes = badges maquette view3 (payload = noms Oracle bruts).
// System I/O → « Disque (système) » : présent dans view3 (bt-orange-sys scoped,
// #c2410c exact maquette) ; les autres tons réutilisent la palette partagée A1.
const CLASS_LABELS: Record<string, ClassInfo> = {
  'User I/O': { label: 'Disque (données)', tone: 'bt-amber' },
  'System I/O': { label: 'Disque (système)', tone: 'bt-orange-sys' },
  Scheduler: { label: 'Planificateur', tone: 'bt-sky' },
  Other: { label: 'Autres', tone: 'bt-gray' },
  Application: { label: 'Verrous app', tone: 'bt-orange' },
  Commit: { label: 'Validation', tone: 'bt-green' },
  Concurrency: { label: 'Contention', tone: 'bt-red' },
  Network: { label: 'Réseau client', tone: 'bt-blue' }
}
function classInfo(waitClass: string): ClassInfo {
  return CLASS_LABELS[waitClass] ?? { label: waitClass, tone: 'bt-gray' }
}

// Descriptions d'événements : verbatim maquette vue3 (événements non listés =
// pas de description, comme la maquette qui laisse la ligne vide).
const EVENT_DESC: Record<string, string> = {
  'direct path write': 'Écriture directe - Opérations de tri ou chargement',
  'db file sequential read': "Lecture d'un seul bloc (accès par index)",
  'db file scattered read': 'Lecture de plusieurs blocs (full table scan)',
  'log file sync': "Attente de l'écriture du commit dans les journaux",
  'direct path read': 'Lecture directe (bypass buffer cache) - Grandes tables',
  'library cache lock': 'Verrou sur le cache de bibliothèque - Compilation SQL',
  'Disk file operations I/O': 'Opérations fichiers (création/suppression) - Normal si peu fréquent',
  'control file parallel write': 'Écriture parallèle des fichiers de contrôle'
}
function note(event: string): string | undefined {
  return EVENT_DESC[event]
}

/** Durée : maquette vue3 « <1s », « 3s » (arrondi entier), min/h si grandes valeurs. */
function fmtDur(v: number): string {
  if (!Number.isFinite(v) || v < 0) return '—'
  if (v < 1) return '<1s'
  if (v < 60) return `${Math.round(v)}s`
  if (v < 3600) return `${Math.round(v / 60)}min`
  return `${(v / 3600).toFixed(1)}h`
}

/** Latence : maquette « 0ms », « <1ms », « 34ms ». */
function fmtMs(v: number): string {
  if (!Number.isFinite(v) || v < 0) return '—'
  if (v === 0) return '0ms'
  if (v < 1) return '<1ms'
  return `${Math.round(v)}ms`
}

function fmtCount(v: number): string {
  return Number.isFinite(v) ? v.toLocaleString('fr-FR') : '—'
}

// Ton de la colonne Moy/evt — règle déduite des 20 lignes de la maquette view3 :
// classe I/O (User I/O / System I/O) ET 0 < latence ≤ 1 ms → vert ;
// classe I/O ET latence strictement 0 → gris clair ; sinon gris.
const IO_CLASSES = new Set(['User I/O', 'System I/O'])
function avgTone(e: { wait_class: string; avg_wait_ms: number }): string {
  const v = Number(e.avg_wait_ms)
  if (!Number.isFinite(v)) return 'mute'
  if (IO_CLASSES.has(e.wait_class)) {
    if (v > 0 && v <= 1) return 'good'
    if (v === 0) return 'zero'
  }
  return 'mute'
}
</script>

<template>
  <div class="tab-pane">
    <!-- (a) Collecte absente : carte minimale (convention A1/A2) -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head"><h3>Historique cumulé des événements</h3></div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <template v-else>
      <!-- Résumé (maquette vue3) — composé uniquement avec les données dispo -->
      <div v-if="rows.length" class="summary">
        <span class="summary-label">Résumé :</span>
        Les {{ rows.length }} principaux événements ({{ activeClassCount }} classes actives).<template
          v-if="dominant"
        > L'événement dominant est "{{ dominant.event }}" ({{ classInfo(dominant.wait_class).label }},
        {{ dominantPct }}% du temps d'attente).</template>
      </div>

      <article class="content-card">
        <div class="card-head row">
          <h3><i class="pi pi-chart-bar" aria-hidden="true"></i>Historique cumulé des événements</h3>
          <div class="head-side">
            <span class="note">% = part du temps d'attente total</span>
            <span class="badge">Depuis le démarrage</span>
            <span class="badge">{{ rows.length }} événements</span>
          </div>
        </div>

        <div v-if="!rows.length" class="muted">Aucune donnée collectée.</div>

        <div v-else class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Événement</th>
                <th>Classe</th>
                <th class="num">Total attentes</th>
                <th class="num">Temps total</th>
                <th class="num">Moy/evt</th>
                <th>impact</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="e in rows" :key="e.event">
                <td>
                  <div class="ev-cell">
                    <p class="ev-name">{{ e.event }}</p>
                    <p v-if="note(e.event)" class="ev-note">{{ note(e.event) }}</p>
                  </div>
                </td>
                <td>
                  <span class="badge" :class="classInfo(e.wait_class).tone">
                    {{ classInfo(e.wait_class).label }}
                  </span>
                </td>
                <td class="num mono">{{ fmtCount(e.total_waits) }}</td>
                <td class="num mono">{{ fmtDur(e.time_waited_s) }}</td>
                <td class="num mono" :class="`avg-${avgTone(e)}`">{{ fmtMs(e.avg_wait_ms) }}</td>
                <td>
                  <div class="impact">
                    <div class="impact-track">
                      <div class="impact-fill" :style="{ width: pct(e.time_waited_s) + '%' }"></div>
                    </div>
                    <span class="impact-pct">{{ pct(e.time_waited_s).toFixed(2) }}%</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Astuce (verbatim maquette vue3, classe partagée A1) -->
        <div v-if="rows.length" class="astuce">
          <p>
            <strong>Astuce :</strong> Le % indique la part relative du temps d'attente, pas un niveau
            de gravité. Une classe dominante n'est problématique que si sa latence est élevée ou si
            des sessions critiques apparaissent.
          </p>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées A1/A2) */
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.card-head { margin-bottom: 1rem; }
.card-head.row { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-start; flex-wrap: wrap; }
.card-head h3 { margin: 0; display: flex; align-items: center; gap: .5rem; font-size: 1.2rem; color: #111827; flex-wrap: wrap; }
/* Maquette view3 : icône lucide chart-column text-orange-600 */
.card-head h3 i { font-size: 1.05rem; color: #ea580c; }
.head-side { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; justify-content: flex-end; }
/* Maquette : text-[10px] text-gray-400 hidden sm:inline */
.note { display: none; font-size: .625rem; color: #9ca3af; }
@media (min-width: 640px) { .note { display: inline; } }
.muted { color: #6b7280; font-size: .84rem; }

/* Badges (palette partagée A1 + bt-orange-sys view3) */
.badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; background: #fff; border: 1px solid #e5e7eb; color: #374151; }
.badge.bt-amber { background: #fef3c7; border-color: transparent; color: #b45309; }
.badge.bt-sky { background: #e0f2fe; border-color: transparent; color: #0369a1; }
.badge.bt-gray { background: #f3f4f6; border-color: transparent; color: #4b5563; }
.badge.bt-orange { background: #ffedd5; border-color: transparent; color: #9a3412; }
.badge.bt-orange-sys { background: #ffedd5; border-color: transparent; color: #c2410c; }
.badge.bt-green { background: #dcfce7; border-color: transparent; color: #15803d; }
.badge.bt-red { background: #fee2e2; border-color: transparent; color: #b91c1c; }
.badge.bt-blue { background: #dbeafe; border-color: transparent; color: #1d4ed8; }

/* Résumé (maquette : p-3 bg-gray-50 border rounded text-sm text-gray-700) */
.summary { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: .5rem; padding: .75rem; margin: 0 0 1.5rem; font-size: .875rem; color: #374151; line-height: 1.5; }
.summary-label { font-weight: 500; }

/* Table (structure maquette vue3 : en-tête orange, mono, séparateurs) */
.table-wrap { overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; font-size: .875rem; }
.data-table th, .data-table td { padding: .75rem 1rem; border-bottom: 1px solid #e5e7eb; text-align: left; vertical-align: top; }
.data-table thead th { background: #fff7ed; border-bottom: 1px solid #fed7aa; color: #7c2d12; font-weight: 500; white-space: nowrap; }
.data-table th.num, .data-table td.num { text-align: right; }
.data-table tbody tr:last-child td { border-bottom: 0; }
.data-table tbody tr:hover { background: #f9fafb; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.ev-name { margin: 0; font-weight: 500; color: #111827; }
.ev-note { margin: .15rem 0 0; font-size: .75rem; color: #6b7280; line-height: 1.4; }

/* Colonnes Moy/evt (tons maquette green-600 / gray-600 / gray-500) */
.avg-good { color: #16a34a; }
.avg-mute { color: #4b5563; }
.avg-zero { color: #6b7280; }

/* Impact : barre slate-300 sur piste gray-100 (w-20 h-2) + % */
.impact { display: flex; align-items: center; gap: .5rem; }
.impact-track { width: 5rem; height: .5rem; flex-shrink: 0; background: #f3f4f6; border-radius: 999px; overflow: hidden; }
.impact-fill { height: 100%; background: #cbd5e1; border-radius: 999px; transition: width .3s; }
.impact-pct { font-size: .75rem; font-weight: 500; color: #374151; white-space: nowrap; }

/* Astuce (maquette : gradient orange-50 → amber-50, border orange-200) */
.astuce { margin-top: 1rem; padding: .75rem; background: linear-gradient(to right, #fff7ed, #fffbeb); border: 1px solid #fed7aa; border-radius: .5rem; }
.astuce p { margin: 0; font-size: .875rem; color: #9a3412; line-height: 1.5; }
.astuce strong { font-weight: 600; }

@media (max-width: 640px) {
  .card-head.row { flex-direction: column; gap: .5rem; }
  .head-side { justify-content: flex-start; }
}
</style>
