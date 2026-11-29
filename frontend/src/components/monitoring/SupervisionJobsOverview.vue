<script setup lang="ts">
// A1 — onglet « Résumé » (série08 Page Jobs).
// Anti-fabrication : textes = maquette/bundle FR ; chiffres = props ;
// « — » si donnée absente. Source affichée : DBA_SCHEDULER_JOBS.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  summary: Record<string, any>
  jobs: Array<Record<string, any>>
  runs7d: { total: number; failed: number } | null
}>()

/** Cellule : valeur du payload ou « — » si absente. */
function cell(value: unknown): string {
  if (value == null || value === '') return '—'
  return String(value)
}

/** Somme failed_jobs + broken_jobs, « — » si les deux absentes. */
const failedTotal = computed(() => {
  const failed = props.summary?.failed_jobs
  const broken = props.summary?.broken_jobs
  if (failed == null && broken == null) return '—'
  const f = Number(failed ?? 0)
  const b = Number(broken ?? 0)
  return String((Number.isFinite(f) ? f : 0) + (Number.isFinite(b) ? b : 0))
})

/** Exécutions sur 7 jours : total ou « — » si runs7d absent. */
const runs7dTotal = computed(() =>
  props.runs7d && props.runs7d.total != null ? String(props.runs7d.total) : '—'
)
</script>

<template>
  <div class="tab-pane">
    <article class="content-card">
      <div class="card-head">
        <h3>Résumé des jobs</h3>
        <p>Source : DBA_SCHEDULER_JOBS</p>
      </div>

      <!-- État : collecte absente -->
      <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

      <!-- Chiffres = props ; « — » si undefined -->
      <div v-else class="kv-grid two">
        <div class="kv">
          <span>Total</span>
          <strong>{{ cell(summary?.total_jobs) }}</strong>
        </div>
        <div class="kv">
          <span>Activés</span>
          <strong>{{ cell(summary?.enabled_jobs) }}</strong>
        </div>
        <div class="kv">
          <span>En échec</span>
          <strong>{{ failedTotal }}</strong>
        </div>
        <div class="kv">
          <span>En cours</span>
          <strong>{{ cell(summary?.running_jobs) }}</strong>
        </div>
        <div class="kv">
          <span>Planifiés</span>
          <strong>{{ cell(summary?.scheduled_jobs) }}</strong>
        </div>
        <div class="kv">
          <span>Exécutions 7 jours</span>
          <strong>{{ runs7dTotal }}</strong>
        </div>
      </div>

      <!-- Pied de carte : aucune exécution sur 7 jours -->
      <p v-if="runs7d && runs7d.total === 0" class="muted card-foot">
        Aucune exécution sur 7 jours.
      </p>
    </article>
  </div>
</template>

<style scoped>
/* Carte (classe canonique — copiée de SupervisionJobsAdvanced.vue) */
.content-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  padding: 1.5rem;
}

/* En-tête de carte */
.card-head {
  margin-bottom: 1rem;
}
.card-head h3 {
  margin: 0;
  font-size: 1.2rem;
  color: #111827;
}
.card-head p {
  margin: 0.35rem 0 0;
  color: #6b7280;
  font-size: 0.84rem;
}

/* Grille de valeurs clé */
.kv-grid {
  display: grid;
  gap: 0.75rem;
}
.kv-grid.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.kv {
  padding: 0.7rem 0.75rem;
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 0.5rem;
}
.kv span {
  display: block;
  font-size: 0.73rem;
  color: #6b7280;
  margin-bottom: 0.2rem;
}
.kv strong {
  font-size: 0.88rem;
  color: #111827;
}

/* Texte discret (copié de SupervisionJobsAdvanced.vue) */
.muted {
  color: #6b7280;
  font-size: 0.85rem;
}
.card-foot {
  margin: 1rem 0 0;
}

@media (max-width: 640px) {
  .kv-grid.two {
    grid-template-columns: 1fr;
  }
}
</style>
