<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (maquettes 14_supervision_view.htm + 14_supervision_view11.htm).
// Structure identique sur les 2 captures (view11 ajoute uniquement le hover du hero, hors périmètre) :
//   1. Bannière « Diagnostic licence » — texte FR verbatim maquette ; le nombre d'éléments
//      est dérivé du payload (payantes + management packs + usage payant) : la maquette
//      affiche 9 = 6 + 2 + 1 sur le jeu de démonstration.
//   2. Carte « Synthèse licence » — badge « N/7 sources » (coverage_sources / barème 7)
//      + 4 lignes de synthèse : Édition observée, Options payantes, Management Packs,
//      Usage payant (libellés verbatim maquette, chiffres = payload).
// !hasReal → carte « Aucune donnée collectée. »
// Limite d'extraction : la ligne HTML de la maquette (>20 000 car) est tronquée à 2 000 car
// par les outils de lecture et l'extraction python est indisponible (bash refusé) — seuls les
// blocs ci-dessus ont pu être vérifiés caractère par caractère ; une carte suivante (h3 +
// « Sources : V$OPTION, V$PARAMETER… DBA_REGISTRY ») existe au-delà de ~3 000 car mais son
// titre n'a pas pu être lu (gap détaillé dans le rapport de fin de sous-tâche).
import { computed } from 'vue'

const props = defineProps<{
  /** Snapshot domaine licenses collecté (status === 'success'). */
  hasReal: boolean
  /** Payload licenses : { features[], options[], summary{management_pack_access, coverage_sources} }. */
  payload: Record<string, any>
}>()

const options = computed(() => (props.payload?.options as any[] | undefined) || [])
const features = computed(() => (props.payload?.features as any[] | undefined) || [])
const summary = computed<Record<string, any>>(() => props.payload?.summary || {})

/** Options payantes — même jeu de paramètres que le hero du parent (maquette14). */
const PAID_OPTIONS = new Set([
  'PARTITIONING', 'OLAP', 'SPATIAL', 'DATAMASKING', 'ADVANCED COMPRESSION',
  'ADVANCED SECURITY', 'LABEL SECURITY', 'DATABASE VAULT',
  'REAL APPLICATION CLUSTERS', 'ADVANCED INDEXING'
])

const paidOptions = computed(() =>
  options.value.filter((o) =>
    String(o.value || '').toUpperCase() === 'TRUE' &&
    PAID_OPTIONS.has(String(o.parameter || '').toUpperCase().replace(/_/g, ' '))
  ).length)

/** Usage payant : features actuellement utilisées (currently_used = TRUE). */
const paidUsage = computed(() =>
  features.value.filter((f) => String(f.currently_used || '').toUpperCase() === 'TRUE').length)

/** control_management_pack_access : NONE | DIAGNOSTICS | TUNING | DIAGNOSTICS+TUNING. */
const pack = computed(() => String(summary.value.management_pack_access || 'NONE').toUpperCase())

/** Nombre de management packs configurés (DIAG+TUNING → 2). */
const packCount = computed(() =>
  pack.value === 'NONE' ? 0 : pack.value.split('+').filter((p) => p.trim().length > 0).length)

/** Éléments à vérifier contractuellement (bannière maquette : 6 + 2 + 1 = 9). */
const checkCount = computed(() => paidOptions.value + packCount.value + paidUsage.value)

/** coverage_sources → badge « N/7 sources » (barème couverture : 7 sources). */
const coverage = computed(() => {
  const v = summary.value.coverage_sources
  return typeof v === 'number' && Number.isFinite(v) ? v : null
})

/** Libellé des management packs : noms de packs (maquette : « Diagnostics Pack », « Tuning Pack »). */
const PACK_NAMES: Record<string, string> = {
  DIAG: 'Diagnostics Pack',
  DIAGNOSTICS: 'Diagnostics Pack',
  TUNING: 'Tuning Pack'
}
const packLabel = computed(() => {
  if (pack.value === 'NONE') return 'Aucun management pack configuré'
  return pack.value
    .split('+')
    .map((p) => PACK_NAMES[p.trim()] ?? p.trim())
    .join(' + ')
})
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-certificate" aria-hidden="true"></i>Synthèse licence</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <template v-else>
      <!-- Bannière Diagnostic licence (maquette14 : liseré orange 4px, fond orange-50) -->
      <div class="diag-banner">
        <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
        <div class="diag-body">
          <h3 class="diag-title">Diagnostic licence</h3>
          <p class="diag-text">Attention requise : {{ checkCount }} éléments nécessitent une vérification contractuelle. Planifier une revue avec votre DBA et service achats.</p>
          <p class="diag-note">Analyse technique uniquement — seul votre contrat Oracle fait foi.</p>
        </div>
      </div>

      <!-- Carte Synthèse licence (badge « N/7 sources » + 4 lignes de synthèse) -->
      <article class="content-card">
        <div class="card-head row">
          <h3><i class="pi pi-chart-pie" aria-hidden="true"></i>Synthèse licence</h3>
          <span class="badge">{{ coverage != null ? coverage + '/7 sources' : '—' }}</span>
        </div>
        <div class="synth-list">
          <div class="synth-row">
            <span class="synth-label">Édition observée</span>
            <span class="synth-value">Enterprise</span>
          </div>
          <div class="synth-row">
            <span class="synth-label">Options payantes</span>
            <span class="synth-value" :class="{ 'is-warn': paidOptions > 0 }">{{ paidOptions }}</span>
          </div>
          <div class="synth-row">
            <span class="synth-label">Management Packs</span>
            <span class="synth-value" :class="{ 'is-warn': pack !== 'NONE' }">{{ packLabel }}</span>
          </div>
          <div class="synth-row">
            <span class="synth-label">Usage payant</span>
            <span class="synth-value" :class="{ 'is-warn': paidUsage > 0 }">{{ paidUsage }}</span>
          </div>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Bannière (maquette14 : bg orange-50 + border-l-4 orange-300 + icône triangle-alert) */
.diag-banner {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 1rem;
  border-radius: 0.5rem;
  background: #fff7ed;
  border-left: 4px solid #fed7aa;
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
.diag-note {
  margin: 0.375rem 0 0;
  font-size: 0.75rem;
  line-height: 1.5;
  color: #9a3412;
  opacity: 0.7;
  font-style: italic;
}

/* Lignes de synthèse (libellé à gauche, valeur à droite) */
.synth-list { display: flex; flex-direction: column; }
.synth-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.7rem 0;
  border-bottom: 1px solid #f3f4f6;
}
.synth-row:first-child { padding-top: 0; }
.synth-row:last-child { border-bottom: 0; padding-bottom: 0; }
.synth-label {
  font-size: 0.875rem;
  color: #4b5563;
  min-width: 0;
}
.synth-value {
  font-size: 0.875rem;
  font-weight: 600;
  color: #111827;
  text-align: right;
}
.synth-value.is-warn { color: #ea580c; }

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
  font-size: 1.2rem;
  color: #111827;
}
.card-head h3 i { color: #6b7280; }
.card-head.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.card-head.row h3 { font-size: 1.125rem; font-weight: 600; }
.badge {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  color: #4b5563;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}
.muted { color: #6b7280; font-size: 0.85rem; }

@media (max-width: 640px) {
  .card-head.row { flex-direction: column; align-items: flex-start; }
  .synth-row { flex-direction: column; align-items: flex-start; gap: 0.15rem; }
  .synth-value { text-align: left; }
}
</style>
