<script setup lang="ts">
// Onglet ARCHIVELOG (maquette05_view2 — « Configuration ARCHIVELOG »).
// Textes FR repris verbatim de la maquette ; données = props uniquement (anti-fabrication).
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  db: Record<string, any>
  arch: Record<string, any>
  fra: Record<string, any>
  destinations: Array<Record<string, any>>
}>()

// Statut du mode (payload database.log_mode).
const isArchivelog = computed(() => String(props.db?.log_mode || '').toUpperCase() === 'ARCHIVELOG')

// Destination : FRA (v$recovery_file_dest.name) + chemin (v$archive_dest.destination).
const fraName = computed(() => props.fra?.name || '—')
const destPath = computed(() => {
  const path = props.destinations?.[0]?.destination
  return path || 'Emplacement par défaut Oracle' // texte maquette (fallback)
})

// Espace FRA : %, libre (limit - used), total.
const usedPct = computed(() => (typeof props.fra?.used_pct === 'number' ? props.fra.used_pct : null))
const limitGb = computed(() => (typeof props.fra?.limit_gb === 'number' ? props.fra.limit_gb : null))
const usedGb = computed(() => (typeof props.fra?.used_gb === 'number' ? props.fra.used_gb : null))
const freeGb = computed(() => {
  if (limitGb.value == null || usedGb.value == null) return null
  return Math.round((limitGb.value - usedGb.value) * 100) / 100
})
const pctLabel = computed(() => (usedPct.value != null ? `${usedPct.value}%` : '—'))
const freeLabel = computed(() => (freeGb.value != null ? `${freeGb.value} GB` : '—'))
const totalLabel = computed(() => (limitGb.value != null ? `${limitGb.value} GB` : '—'))

// Activité d'archivage.
const archivedCount = computed(() => (typeof props.arch?.archived_count === 'number' ? props.arch.archived_count : null))
const avgMb = computed(() => (typeof props.arch?.avg_mb === 'number' ? props.arch.avg_mb : null))
const countLabel = computed(() => (archivedCount.value != null ? String(archivedCount.value) : '—'))
const avgLabel = computed(() => (avgMb.value != null ? `${avgMb.value} MB` : '—'))
// Gaps anti-fabrication (absents du payload) : « Dernier basculement » (temps depuis
// dernier switch) et « Estimé/jour » ne sont pas collectés → « — ».
const lastSwitchLabel = '—'
const perDayLabel = '—'
</script>

<template>
  <div class="tab-pane">
    <article class="content-card">
      <template v-if="hasReal">
        <!-- Statut (maquette : bandeau + badge + texte de protection) -->
        <div class="arch-banner" :class="isArchivelog ? 'on' : 'off'">
          <div class="ab-head">
            <div class="ab-title">
              <i class="pi pi-save" aria-hidden="true"></i>
              <h3>Configuration ARCHIVELOG</h3>
            </div>
            <span class="ab-badge">{{ isArchivelog ? 'Activé' : 'Attention' }}</span>
          </div>
          <p v-if="isArchivelog" class="ab-text">
            Protection complète — Sauvegarde à chaud et récupération point-in-time disponibles
          </p>
          <!-- État NOARCHIVELOG : absent de la maquette05_view2 (capture en ARCHIVELOG) ;
               texte repris verbatim du KPI hero maquette05 (contrat parent). -->
          <p v-else class="ab-text">
            Mode NOARCHIVELOG — Seules les sauvegardes à froid (base arrêtée) sont possibles.
            Aucune récupération point-in-time. Activez ARCHIVELOG pour protéger vos données en production.
          </p>
        </div>

        <div class="arch-grid">
          <!-- Destination (FRA / chemin) -->
          <section class="arch-card">
            <div class="ac-head">
              <h4 class="ac-title"><i class="pi pi-map-marker" aria-hidden="true"></i>Destination</h4>
            </div>
            <div class="kv-grid two">
              <div class="kv"><span>FRA</span><strong>{{ fraName }}</strong></div>
              <div class="kv"><span>Chemin</span><strong>{{ destPath }}</strong></div>
            </div>
          </section>

          <!-- Espace (%, libre, total) -->
          <section class="arch-card">
            <div class="ac-head">
              <h4 class="ac-title"><i class="pi pi-hdd" aria-hidden="true"></i>Espace</h4>
            </div>
            <div class="kv-grid three">
              <div class="kv"><span>%</span><strong>{{ pctLabel }}</strong></div>
              <div class="kv"><span>Libre</span><strong>{{ freeLabel }}</strong></div>
              <div class="kv"><span>Total</span><strong>{{ totalLabel }}</strong></div>
            </div>
          </section>

          <!-- Activité d'archivage (dernier basculement, fichiers, taille moyenne, estimé/jour) -->
          <section class="arch-card">
            <div class="ac-head">
              <h4 class="ac-title"><i class="pi pi-sync" aria-hidden="true"></i>Activité d'archivage</h4>
            </div>
            <div class="kv-grid four">
              <div class="kv"><span>Dernier basculement</span><strong>{{ lastSwitchLabel }}</strong></div>
              <div class="kv"><span>Fichiers</span><strong>{{ countLabel }}</strong></div>
              <div class="kv"><span>Taille moyenne</span><strong>{{ avgLabel }}</strong></div>
              <div class="kv"><span>Estimé/jour</span><strong>{{ perDayLabel }}</strong></div>
            </div>
          </section>

          <!-- Capacités actives (pills) -->
          <section class="arch-card">
            <div class="ac-head">
              <h4 class="ac-title"><i class="pi pi-shield" aria-hidden="true"></i>Capacités actives</h4>
            </div>
            <div class="pills">
              <span class="pill" :class="isArchivelog ? 'on' : 'off'">Sauvegarde à chaud</span>
              <span class="pill" :class="isArchivelog ? 'on' : 'off'">Récupération point-in-time</span>
            </div>
          </section>
        </div>
      </template>
      <div v-else class="muted">Aucune donnée collectée.</div>
    </article>
  </div>
</template>

<style scoped>
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
/* Bandeau statut (maquette : bg-green-50 / border-green-200 / badge green-100) */
.arch-banner{padding:1rem;border-radius:.5rem;border:1px solid;margin-bottom:1rem}
.arch-banner.on{background:#f0fdf4;border-color:#bbf7d0}
.arch-banner.off{background:#fef2f2;border-color:#fecaca}
.ab-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.25rem}
.ab-title{display:flex;align-items:center;gap:.5rem;min-width:0}
.ab-title i{font-size:1.25rem}
.arch-banner.on .ab-title i{color:#16a34a}
.arch-banner.off .ab-title i{color:#dc2626}
.ab-title h3{margin:0;font-size:1.125rem;font-weight:600;color:#111827}
.ab-badge{display:inline-flex;align-items:center;padding:.125rem .5rem;border-radius:.25rem;font-size:.75rem;font-weight:600;white-space:nowrap}
.arch-banner.on .ab-badge{background:#dcfce7;color:#15803d}
.arch-banner.off .ab-badge{background:#fee2e2;color:#b91c1c}
.ab-text{margin:.25rem 0 0;font-size:.875rem;line-height:1.45}
.arch-banner.on .ab-text{color:#166534}
.arch-banner.off .ab-text{color:#b91c1c}
/* Grille cartes (maquette : grid grid-cols-1 gap-4) */
.arch-grid{display:grid;grid-template-columns:1fr;gap:1rem}
.arch-card{background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;padding:1rem;display:flex;flex-direction:column;gap:.75rem}
.ac-head{display:flex;align-items:center;justify-content:space-between}
.ac-title{margin:0;display:flex;align-items:center;gap:.375rem;font-size:.875rem;font-weight:600;color:#111827}
.ac-title i{font-size:.9rem;color:#6b7280}
/* KV (pattern Phase-0 canonical) */
.kv-grid{display:grid;gap:.75rem}
.kv-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}
.kv-grid.three{grid-template-columns:repeat(3,minmax(0,1fr))}
.kv-grid.four{grid-template-columns:repeat(4,minmax(0,1fr))}
.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem;min-width:0}
.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}
.kv strong{font-size:.88rem;color:#111827;word-break:break-word}
/* Pills capacités actives */
.pills{display:flex;flex-wrap:wrap;gap:.5rem}
.pill{display:inline-flex;align-items:center;padding:.25rem .75rem;border:1px solid;border-radius:999px;font-size:.75rem;font-weight:600;white-space:nowrap}
.pill.on{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}
.pill.off{background:#f8fafc;border-color:#e2e8f0;color:#94a3b8}
.muted{color:#6b7280;font-size:.88rem}
@media (max-width:1200px){
  .kv-grid.four{grid-template-columns:repeat(2,minmax(0,1fr))}
  .kv-grid.three{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:640px){
  .content-card{padding:1rem}
  .kv-grid.two,.kv-grid.three,.kv-grid.four{grid-template-columns:1fr}
}
</style>
