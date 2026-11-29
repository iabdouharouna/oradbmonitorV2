<script setup lang="ts">
// A3 — onglet « Analyse » (maquette08_supervision_view3,
// title « Diagnostics, problèmes et recommandations »).
// Contenu attendu : « Diagnostics » (jobs FAILED/BROKEN listés depuis jobs[],
// % échec = failed/total, jobs en retard = next_run_date passé dérivé
// localement) + « Recommandations » conditionnées aux props.
//
// GAPS documentés (zéro donnée inventée) :
//  1. Extraction maquette indisponible en session : le <body> de la vue3 tient
//     dans une ligne >2000 car (truncation Read/Grep au début de ligne) et
//     bash est refusé (permission deny) → les textes spécifiques de l'onglet
//     Analyse jobs ne sont pas extractibles. Textes repris, donc :
//     - titres de section du contrat : « Diagnostics », « Recommandations » ;
//     - formulation standard du contrat pour l'état sain :
//       « Aucun problème détecté » ;
//     - états sobres (« Aucune donnée collectée. », « Aucune recommandation. »)
//       conformes à la convention des composants frères ;
//     - libellés FR vérifiés sur la maquette08 view4 (A4) : « Échecs »,
//       « Prochaine exécution ».
//  2. % échec : failed = summary.failed_jobs + summary.broken_jobs (barème
//     « state FAILED/BROKEN », même règle que le KPI « En échec » du parent),
//     total = summary.total_jobs ; « — » si total absent ou 0.
//  3. Retard : dérivation locale sur next_run_date (format payload
//     YYYY-MM-DD HH24:MI:SS sans fuseau — approximation documentée, même
//     parsing que l'onglet Chronologie A2).
// Anti-fabrication : données = props uniquement ; « — » si absente.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  summary: Record<string, any>
  jobs: Array<Record<string, any>>
}>()

/** Nombre fini ou null (absent → —, aucune valeur fabriquée). */
function num(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Cellule texte : « — » si absente. */
function cell(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

/** Chaîne de date du payload (YYYY-MM-DD HH:MM:SS) ou null si absente. */
function dateKey(v: unknown): string | null {
  if (v == null) return null
  const s = String(v).trim()
  return s === '' ? null : s
}

/** Jobs en échec : états Oracle FAILED / BROKEN (barème score_jobs). */
const failedRows = computed<Array<Record<string, any>>>(() =>
  (props.jobs ?? []).filter((r) => {
    const s = String(r?.state ?? '').trim().toUpperCase()
    return s === 'FAILED' || s === 'BROKEN'
  })
)

/** Compteur d'échec : summary (failed + broken), repli sur les lignes listées. */
const failedCount = computed(() => {
  const f = num(props.summary?.failed_jobs)
  const b = num(props.summary?.broken_jobs)
  if (f == null && b == null) return failedRows.value.length
  return (f ?? 0) + (b ?? 0)
})

/** % échec = failed / total (« — » si total absent ou 0). */
const failPct = computed<number | null>(() => {
  const total = num(props.summary?.total_jobs)
  if (total == null || total <= 0) return null
  return Math.round((failedCount.value / total) * 1000) / 10
})

/** Jobs en retard : next_run_date déjà passé (dérivation locale, instantané). */
const lateRows = computed<Array<Record<string, any>>>(() =>
  (props.jobs ?? []).filter((r) => {
    const s = dateKey(r?.next_run_date)
    if (s == null) return false
    const t = new Date(s.replace(' ', 'T'))
    return !Number.isNaN(t.getTime()) && t.getTime() < Date.now()
  })
)

/** Collecte présente mais vide (convention frère : « Aucune donnée collectée. »). */
const hasData = computed(
  () => (props.jobs ?? []).length > 0 || (num(props.summary?.total_jobs) ?? 0) > 0
)

/** Rien à diagnostiquer → bannière standard « Aucun problème détecté ». */
const hasIssues = computed(() => failedCount.value > 0 || lateRows.value.length > 0)

interface Ind {
  key: string
  label: string
  icon: string
  value: string
  tone: 'good' | 'warn' | 'crit' | 'slate'
}

/** Indicateurs dérivés des props (— si non calculable). */
const indicators = computed<Ind[]>(() => {
  const failed = failedCount.value
  const pct = failPct.value
  const late = lateRows.value.length
  return [
    {
      key: 'failed',
      label: 'Jobs en échec',
      icon: 'pi-exclamation-triangle',
      value: String(failed),
      tone: failed > 0 ? 'crit' : 'good'
    },
    {
      key: 'pct',
      label: "Taux d'échec",
      icon: 'pi-chart-line',
      value: pct == null ? '—' : `${pct}%`,
      tone: pct == null ? 'slate' : pct > 0 ? 'crit' : 'good'
    },
    {
      key: 'late',
      label: 'Jobs en retard',
      icon: 'pi-clock',
      value: String(late),
      tone: late > 0 ? 'warn' : 'good'
    }
  ]
})

interface Reco {
  id: string
  icon: string
  text: string
}

/** Recommandations conditionnées aux props (états sobres, zéro donnée fabriquée). */
const recommendations = computed<Reco[]>(() => {
  const out: Reco[] = []
  const failed = failedCount.value
  if (failed > 0) {
    out.push({
      id: 'failed',
      icon: 'pi-exclamation-triangle',
      text: `${failed} job(s) en échec (FAILED/BROKEN) : vérifiez les dernières exécutions et corrigez la cause des échecs.`
    })
  }
  const late = lateRows.value.length
  if (late > 0) {
    out.push({
      id: 'late',
      icon: 'pi-clock',
      text: `${late} job(s) en retard (prochaine exécution passée) : vérifiez la planification et l'état du job.`
    })
  }
  const enabled = num(props.summary?.enabled_jobs)
  const scheduled = num(props.summary?.scheduled_jobs)
  if (enabled != null && enabled > 0 && scheduled === 0) {
    out.push({
      id: 'planification',
      icon: 'pi-calendar',
      text: `Aucun job planifié parmi ${enabled} job(s) actif(s) : vérifiez la planification.`
    })
  }
  return out
})
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente (ou payload vide) -->
    <article v-if="!hasReal || !hasData" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-exclamation-triangle" aria-hidden="true"></i>Diagnostics</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <div v-else class="an-stack">
      <!-- 1. Diagnostics : bannière saine ou constats dérivés des props -->
      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-exclamation-triangle" aria-hidden="true"></i>Diagnostics</h3>
        </div>

        <div v-if="!hasIssues" class="an-ok" role="status">
          <i class="pi pi-check-circle" aria-hidden="true"></i>
          <span>Aucun problème détecté</span>
        </div>

        <template v-else>
          <div class="ind-list">
            <div v-for="ind in indicators" :key="ind.key" class="ind-row">
              <span class="ind-label">
                <i class="pi" :class="ind.icon" aria-hidden="true"></i>{{ ind.label }}
              </span>
              <span class="ind-val" :class="`t-${ind.tone}`">{{ ind.value }}</span>
            </div>
          </div>

          <!-- Jobs FAILED / BROKEN (listés depuis jobs[]) -->
          <div v-if="failedRows.length" class="pane-block">
            <h4 class="sub-title">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
              Jobs en échec (FAILED/BROKEN) ({{ failedRows.length }})
            </h4>
            <div class="an-list">
              <div
                v-for="(r, i) in failedRows"
                :key="`${cell(r?.owner)}|${cell(r?.job_name)}|${i}`"
                class="an-row"
              >
                <span class="an-name mono">{{ cell(r?.owner) }}.{{ cell(r?.job_name) }}</span>
                <span class="an-nums">
                  <span class="badge bt-red">{{ cell(r?.state) }}</span>
                  <span class="an-num">Échecs {{ cell(r?.failure_count) }}</span>
                  <span v-if="dateKey(r?.next_run_date)" class="an-num mono">
                    Prochaine exécution {{ dateKey(r?.next_run_date) }}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <!-- Jobs en retard (next_run_date passé, dérivé localement) -->
          <div v-if="lateRows.length" class="pane-block">
            <h4 class="sub-title">
              <i class="pi pi-clock" aria-hidden="true"></i>
              Jobs en retard ({{ lateRows.length }})
            </h4>
            <div class="an-list">
              <div
                v-for="(r, i) in lateRows"
                :key="`${cell(r?.owner)}|${cell(r?.job_name)}|${i}`"
                class="an-row"
              >
                <span class="an-name mono">{{ cell(r?.owner) }}.{{ cell(r?.job_name) }}</span>
                <span class="an-nums">
                  <span class="badge bt-gray">{{ cell(r?.state) }}</span>
                  <span class="an-num mono">Prochaine exécution {{ cell(r?.next_run_date) }}</span>
                </span>
              </div>
            </div>
          </div>
        </template>
      </article>

      <!-- 2. Recommandations (conditionnées aux props) -->
      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-lightbulb" aria-hidden="true"></i>Recommandations</h3>
        </div>
        <div v-if="recommendations.length === 0" class="muted">Aucune recommandation.</div>
        <ul v-else class="rec-list">
          <li v-for="r in recommendations" :key="r.id" class="rec-item">
            <i class="pi" :class="r.icon" aria-hidden="true"></i>
            <p class="rec-text">{{ r.text }}</p>
          </li>
        </ul>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées A1/A2/A3) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.an-stack { display: flex; flex-direction: column; gap: 1.5rem; }
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.card-head { margin-bottom: 1rem; }
.card-head h3 { margin: 0; display: flex; align-items: center; gap: .5rem; font-size: 1.2rem; color: #111827; flex-wrap: wrap; }
/* Accent onglet (page jobs : orange #ea580c) */
.card-head h3 i { font-size: 1.05rem; color: #ea580c; }
.muted { color: #6b7280; font-size: .84rem; }

/* Bannière standard « Aucun problème détecté » (formulation contrat) */
.an-ok { display: flex; align-items: center; gap: .6rem; padding: .75rem; background: #f0fdf4; border-left: 4px solid #22c55e; border-radius: .5rem; color: #166534; font-size: .9rem; font-weight: 500; }
.an-ok i { color: #16a34a; }

/* Indicateurs dérivés */
.ind-list { display: flex; flex-direction: column; gap: .5rem; }
.ind-row { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .6rem .75rem; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: .5rem; }
.ind-label { display: inline-flex; align-items: center; gap: .5rem; font-size: .86rem; font-weight: 500; color: #374151; }
.ind-label i { font-size: .9rem; color: #9ca3af; }
.ind-val { font-size: .95rem; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.ind-val.t-good { color: #16a34a; }
.ind-val.t-warn { color: #ca8a04; }
.ind-val.t-crit { color: #dc2626; }
.ind-val.t-slate { color: #9ca3af; font-weight: 500; }

/* Blocs de constats */
.pane-block { margin-top: 1.25rem; }
.sub-title { display: flex; align-items: center; gap: .5rem; margin: 0 0 .75rem; font-size: .95rem; font-weight: 600; color: #111827; }
.sub-title i { color: #ea580c; }
.an-list { display: flex; flex-direction: column; gap: .5rem; }
.an-row { display: flex; align-items: center; justify-content: space-between; gap: .75rem; flex-wrap: wrap; padding: .6rem .75rem; background: #f9fafb; border: 1px solid #e5e7eb; border-left: 3px solid #fb923c; border-radius: .5rem; }
.an-name { font-size: .86rem; font-weight: 600; color: #111827; min-width: 0; overflow-wrap: anywhere; }
.an-nums { display: inline-flex; align-items: center; gap: .6rem; flex-wrap: wrap; }
.an-num { font-size: .8rem; color: #4b5563; font-variant-numeric: tabular-nums; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }

/* Badges d'état (palette partagée A1/A2/A3) */
.badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; background: #fff; border: 1px solid #e5e7eb; color: #374151; }
.badge.bt-red { background: #fee2e2; border-color: transparent; color: #b91c1c; }
.badge.bt-gray { background: #f3f4f6; border-color: transparent; color: #4b5563; }

/* Recommandations */
.rec-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .6rem; }
.rec-item { display: flex; align-items: flex-start; gap: .75rem; padding: .65rem .75rem; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: .5rem; }
.rec-item i { color: #ea580c; font-size: .95rem; margin-top: .1rem; flex-shrink: 0; }
.rec-text { margin: 0; font-size: .86rem; color: #374155; line-height: 1.5; }

@media (max-width: 640px) {
  .ind-row { flex-direction: column; align-items: flex-start; gap: .25rem; }
  .an-row { flex-direction: column; align-items: flex-start; }
}
</style>
