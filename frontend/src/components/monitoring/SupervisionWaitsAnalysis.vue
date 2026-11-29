<script setup lang="ts">
import { computed } from 'vue'

// Onglet « Analyse » (maquette06_view4) : Analyse des problèmes + Actions recommandées.
const props = defineProps<{
  hasReal: boolean
  waitClasses: Array<{ wait_class: string; time_waited_s: number; total_waits: number }>
  topEvents: Array<{ event: string; wait_class: string; total_waits: number; time_waited_s: number; avg_wait_ms: number }>
  pct: (v: number) => number
  problemClassCount: number
}>()

// Classes cibles du barème (seuil : part ≥ 5 % du temps d'attente total).
const PROBLEM_CLASSES = ['Concurrency', 'Configuration', 'Application']

/** Classes problématiques réellement présentes (même règle que le compteur du parent). */
const problemClasses = computed(() =>
  props.waitClasses.filter(
    (c) => PROBLEM_CLASSES.includes(c.wait_class) && c.time_waited_s > 0 && props.pct(c.time_waited_s) >= 5
  )
)

/** Événements top liés aux classes problématiques détectées. */
const problemEvents = computed(() => {
  const names = new Set(problemClasses.value.map((c) => c.wait_class))
  return props.topEvents.filter((e) => names.has(e.wait_class))
})

const hasRows = computed(() => props.waitClasses.length > 0)
const healthy = computed(() => props.hasReal && hasRows.value && props.problemClassCount === 0)

function fmtS(v: number): string {
  return `${Math.round(v * 10) / 10} s`
}
function fmtMs(v: number): string {
  return `${Math.round(v * 100) / 100} ms`
}
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-bullseye" aria-hidden="true"></i>Analyse des problèmes</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <div v-else class="an-stack">
      <!-- Carte « Analyse des problèmes » (maquette) -->
      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-bullseye" aria-hidden="true"></i>Analyse des problèmes</h3>
        </div>

        <div v-if="!hasRows" class="muted">Aucune donnée collectée.</div>

        <!-- État sain (maquette) : aucune classe ≥ 5 % -->
        <div v-else-if="healthy" class="an-ok" role="status">
          <i class="pi pi-check-circle" aria-hidden="true"></i>
          <span>Aucune classe problématique</span>
        </div>

        <!-- État problématique : diagnostic fondé sur les props -->
        <div v-else class="an-list">
          <div v-for="c in problemClasses" :key="c.wait_class" class="an-row">
            <span class="an-name">{{ c.wait_class }}</span>
            <span class="an-nums">
              <span class="badge bt-orange">{{ props.pct(c.time_waited_s).toFixed(1) }}%</span>
              <span class="an-num">{{ fmtS(c.time_waited_s) }}</span>
              <span class="an-num">{{ c.total_waits }}</span>
            </span>
          </div>
          <div v-for="e in problemEvents" :key="e.event" class="an-row an-evt">
            <span class="an-name mono">{{ e.event }}</span>
            <span class="an-nums">
              <span class="badge bt-gray">{{ e.wait_class }}</span>
              <span class="an-num">{{ fmtS(e.time_waited_s) }}</span>
              <span class="an-num">{{ fmtMs(e.avg_wait_ms) }}</span>
              <span class="an-num">{{ e.total_waits }}</span>
            </span>
          </div>
        </div>
      </article>

      <!-- Carte « Actions recommandées » (maquette) -->
      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-trending-up" aria-hidden="true"></i>Actions recommandées</h3>
        </div>
        <div v-if="props.problemClassCount === 0" class="an-ok" role="status">
          <i class="pi pi-check-circle" aria-hidden="true"></i>
          <div>
            <strong>Aucune recommandation</strong>
            <p>Aucun problème d'attente détecté, aucune action nécessaire.</p>
          </div>
        </div>
        <div v-else class="muted">—</div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.an-stack{display:flex;flex-direction:column;gap:1.5rem}
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:1rem}
.card-head h3{margin:0;display:flex;align-items:center;gap:.6rem;font-size:1.15rem;font-weight:600;color:#111827}
.card-head h3 i{color:#ea580c;font-size:1.05rem}
.muted{color:#6b7280;font-size:.86rem}
.badge{display:inline-flex;align-items:center;padding:.15rem .5rem;border:1px solid;border-radius:.375rem;font-size:.72rem;font-weight:600;white-space:nowrap}
.bt-orange{background:#fff7ed;border-color:#fed7aa;color:#c2410c}
.bt-gray{background:#f3f4f6;border-color:#e5e7eb;color:#4b5563}
/* Bannière verte « Aucune classe problématique » (maquette) */
.an-ok{display:flex;align-items:center;gap:.6rem;padding:.75rem;background:#f0fdf4;border-left:4px solid #22c55e;border-radius:.5rem;color:#166534;font-size:.9rem;font-weight:500}
.an-ok i{color:#16a34a}
/* Diagnostic (données props uniquement) */
.an-list{display:flex;flex-direction:column;gap:.5rem}
.an-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;padding:.6rem .75rem;background:#f9fafb;border:1px solid #e5e7eb;border-left:3px solid #fb923c;border-radius:.5rem}
.an-row.an-evt{border-left-color:#e5e7eb;background:#fff}
.an-name{font-size:.86rem;font-weight:600;color:#111827;min-width:0;overflow-wrap:anywhere}
.an-name.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:500}
.an-nums{display:inline-flex;align-items:center;gap:.6rem;flex-wrap:wrap}
.an-num{font-size:.8rem;color:#4b5563;font-variant-numeric:tabular-nums}
@media (max-width:640px){
  .an-row{flex-direction:column;align-items:flex-start}
}
</style>
