<script setup lang="ts">
// A4 — onglet « Avancé » (maquette 08_supervision_view4).
// Anti-fabrication : textes = maquette/bundle FR ; chiffres = props ;
// « — » si donnée absente. La maquette view4 expose6 colonnes
// (Propriétaire, Nom du job, Type, État, Prochaine exécution, Échecs) ;
// enabled / last_start_date / run_count ne sont pas rendus dans la maquette.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  systemJobs: Array<Record<string, any>>
  summary: Record<string, any>
}>()

/** Note de l'onglet Avancé (verbatim maquette view4). */
const ADV_NOTE =
  "Les jobs système Oracle sont visibles dans l'onglet Avancé. Source : DBA_SCHEDULER_JOBS."

/** Compteur système : summary.system_jobs, repli sur la taille du tableau. */
const systemCount = computed(() => {
  const raw = props.summary?.system_jobs
  if (raw == null) return props.systemJobs.length
  const n = Number(raw)
  return Number.isFinite(n) ? n : props.systemJobs.length
})

/** Cellule : valeur du payload ou « — » si absente. */
function cell(value: unknown): string {
  if (value == null || value === '') return '—'
  return String(value)
}
</script>

<template>
  <div class="tab-pane" title="Vue complète incluant les jobs système et techniques">
    <!-- État : collecte absente -->
    <div v-if="!hasReal" class="adv-empty muted">Aucune donnée collectée.</div>

    <template v-else>
      <!-- Note maquette (verbatim) + compteur système (chiffres = props) -->
      <div class="adv-top">
        <p class="adv-note">{{ ADV_NOTE }}</p>
        <span class="badge count" :title="`${systemCount} job(s) système collecté(s)`">
          {{ systemCount }} jobs système
        </span>
      </div>

      <article class="content-card">
        <!-- État : aucun job système collecté -->
        <div v-if="systemJobs.length === 0" class="empty-big">
          <i class="pi pi-server" aria-hidden="true"></i>
          <h3>Aucun job système détecté.</h3>
        </div>

        <div v-else class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Propriétaire</th>
                <th>Nom du job</th>
                <th>Type</th>
                <th>État</th>
                <th>Prochaine exécution</th>
                <th>Échecs</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(job, idx) in systemJobs" :key="`${cell(job.job_name)}-${idx}`">
                <td>{{ cell(job.owner) }}</td>
                <td class="adv-mono">{{ cell(job.job_name) }}</td>
                <td>{{ cell(job.job_type) }}</td>
                <td>{{ cell(job.state) }}</td>
                <td class="adv-mono">{{ cell(job.next_run_date) }}</td>
                <td class="adv-num">{{ cell(job.failure_count) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Onglet Avancé (maquette view4) — classes canoniques pi-* */
.tab-pane {
  animation: advFade 0.18s ease;
}
@keyframes advFade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.adv-empty {
  padding: 1.5rem 0;
}

/* Note maquette + compteur */
.adv-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}
.adv-note {
  margin: 0;
  flex: 1;
  min-width: 0;
  font-size: 0.8125rem;
  line-height: 1.55;
  color: #6b7280;
}
.badge {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}
.badge.count {
  background: #f3f4f6;
  color: #374151;
  font-weight: 600;
  border: 1px solid #e5e7eb;
}

/* Carte (classe canonique) */
.content-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  padding: 1.5rem;
}

/* Table (classes canoniques) */
.table-wrap {
  overflow: auto;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
}
.data-table th,
.data-table td {
  padding: 0.8rem 0.65rem;
  border-bottom: 1px solid #edf2f7;
  text-align: left;
  vertical-align: top;
}
.data-table th {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  background: #f9fafb;
}
.data-table tbody tr:hover {
  background: #f9fafb;
}
.adv-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: #111827;
}
.adv-num {
  font-variant-numeric: tabular-nums;
  color: #111827;
}

/* État vide (classe canonique) */
.empty-big {
  text-align: center;
  padding: 2rem 1rem;
}
.empty-big i {
  font-size: 2.5rem;
  color: #9ca3af;
}
.empty-big h3 {
  margin: 0.75rem 0 0;
  color: #374151;
  font-size: 1rem;
}

.muted {
  color: #6b7280;
  font-size: 0.85rem;
}

@media (max-width: 640px) {
  .adv-top {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
