<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (série09 Page Fichiers) : 09_supervision_view + view11.
// Anti-fabrication : textes = maquette FR verbatim ; chiffres = payload dérivés des
// arrays (datafiles / redo_logs / controlfiles) ; « — » si donnée absente ;
// « Aucune donnée collectée. » si !hasReal.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

/** Nombre fini ou null (valeur absente / non exploitable). */
function num(value: unknown): number | null {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** Taille lisible (maquette : « 39 MB », « 1.7 GB ») — GB à 1 décimale si ≥ 1024 MB. */
function fmtSize(mb: number | null): string {
  if (mb == null) return '—'
  if (mb >= 1024) return `${Math.round((mb / 1024) * 10) / 10} GB`
  return `${Math.round(mb)} MB`
}

/** Tableau du payload si présent (clé absente → null → « — »). */
function rows(key: string): Array<Record<string, any>> | null {
  const value = props.payload?.[key]
  return Array.isArray(value) ? (value as Array<Record<string, any>>) : null
}

/** Somme des tailles MB, null si aucune valeur exploitable. */
function sumMb(
  list: Array<Record<string, any>>,
  pick: (row: Record<string, any>) => number | null
): number | null {
  let total = 0
  let found = false
  for (const row of list) {
    const mb = pick(row)
    if (mb != null) {
      total += mb
      found = true
    }
  }
  return found ? total : null
}

const controlRows = computed(() => rows('controlfiles'))
const dataRows = computed(() => rows('datafiles'))
const redoRows = computed(() => rows('redo_logs'))

// Taille d'un control file = block_size × file_size_blks (octets → MB).
function controlSizeMb(list: Array<Record<string, any>>): number | null {
  return sumMb(list, (cf) => {
    const block = num(cf.block_size)
    const blocks = num(cf.file_size_blks)
    return block != null && blocks != null ? (block * blocks) / 1048576 : null
  })
}

// Catégories de la maquette : pastille + nom + badge « OK » + nb fichiers + taille.
const categories = computed(() => [
  {
    name: 'Système',
    color: '#64748b',
    count: controlRows.value ? String(controlRows.value.length) : '—',
    n: controlRows.value?.length ?? 0,
    size: controlRows.value ? fmtSize(controlSizeMb(controlRows.value)) : '—'
  },
  {
    name: 'Données',
    color: '#3b82f6',
    count: dataRows.value ? String(dataRows.value.length) : '—',
    n: dataRows.value?.length ?? 0,
    size: dataRows.value ? fmtSize(sumMb(dataRows.value, (df) => num(df.size_mb))) : '—'
  },
  {
    name: 'Journaux',
    color: '#60a5fa',
    count: redoRows.value ? String(redoRows.value.length) : '—',
    n: redoRows.value?.length ?? 0,
    size: redoRows.value ? fmtSize(sumMb(redoRows.value, (rl) => num(rl.size_mb))) : '—'
  }
])

// Donut : répartition par nombre de fichiers (angles de la maquette recharts).
const donutStyle = computed(() => {
  const total = categories.value.reduce((sum, c) => sum + c.n, 0)
  if (total <= 0) return { background: '#e5e7eb' }
  let acc = 0
  const stops = categories.value.map((c) => {
    const from = (acc / total) * 360
    acc += c.n
    const to = (acc / total) * 360
    return `${c.color} ${from}deg ${to}deg`
  })
  return { background: `conic-gradient(${stops.join(', ')})` }
})

// Présence du SPFILE (payload.spfile = chemin | null).
const spfilePath = computed(() => {
  const value = props.payload?.spfile
  return value != null && value !== '' ? String(value) : '—'
})
</script>

<template>
  <div class="tab-pane fo-pane">
    <!-- Carte « Distribution des fichiers critiques » (maquette 09_supervision_view) -->
    <article class="content-card">
      <div class="card-head card-head-row">
        <h3>Distribution des fichiers critiques</h3>
        <span class="card-info" title="Répartition des fichiers par catégorie">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
        </span>
      </div>

      <!-- État : collecte absente -->
      <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

      <template v-else>
        <div class="dist-chart">
          <div class="dist-donut-area">
            <div
              class="dist-donut" :style="donutStyle"
              role="img" aria-label="Répartition des fichiers par catégorie"
            ></div>
          </div>
          <ul class="dist-legend">
            <li v-for="c in categories" :key="c.name">
              <span class="dist-dot" :style="{ background: c.color }"></span>
              <span>{{ c.name }}</span>
            </li>
          </ul>
        </div>

        <!-- Cartes catégories : compteurs/tailles dérivés des arrays -->
        <div class="cat-grid">
          <article v-for="c in categories" :key="c.name" class="cat-card">
            <div class="cat-top">
              <div class="cat-name">
                <span class="cat-dot" :style="{ background: c.color }"></span>
                <span class="cat-label">{{ c.name }}</span>
              </div>
              <span class="cat-badge">OK</span>
            </div>
            <div class="cat-stats">
              <div class="cat-stat">
                <strong class="cat-stat-value">{{ c.count }}</strong>
                <p class="cat-stat-label">fichiers</p>
              </div>
              <div class="cat-stat">
                <strong class="cat-stat-value">{{ c.size }}</strong>
                <p class="cat-stat-label">taille</p>
              </div>
            </div>
            <!-- Inerte : le parent ne fournit aucun canal vers l'onglet Analyse. -->
            <button type="button" class="cat-btn" disabled>
              <span>Analyse détaillée →</span>
              <i class="pi pi-chevron-right" aria-hidden="true"></i>
            </button>
          </article>
        </div>
      </template>
    </article>

    <!-- Section SPFILE (maquette 09_supervision_view11) -->
    <section class="content-card spfile-card">
      <div class="card-head">
        <h3>Qu'est-ce que le SPFILE ?</h3>
      </div>
      <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>
      <div v-else class="spfile-row">
        <i class="pi pi-file" aria-hidden="true"></i>
        <code class="spfile-path">{{ spfilePath }}</code>
      </div>
      <!-- Paragraphe explicatif de la maquette view11 non extractible (ligne >2000 caractères,
           bash restreint) : texte à compléter par l'orchestrateur. -->
    </section>
  </div>
</template>

<style scoped>
/* Racine : empilement Distribution → section SPFILE */
.fo-pane {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

/* Carte (classe canonique — alignée SupervisionJobsOverview.vue) */
.content-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  padding: 1.5rem;
}

/* En-tête de carte (maquette : p-4 border-b + h3 justify-between) */
.card-head {
  margin-bottom: 1rem;
  padding-bottom: 0.875rem;
  border-bottom: 1px solid #f3f4f6;
}
.card-head h3 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}
.card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
.card-info {
  display: inline-flex;
  color: #9ca3af;
  cursor: help;
}
.card-info i {
  font-size: 1rem;
}

/* Texte discret */
.muted {
  color: #6b7280;
  font-size: 0.85rem;
}

/* Donut + légende (maquette : recharts pie, h-64, légende bas 36px) */
.dist-chart {
  height: 16rem;
  display: flex;
  flex-direction: column;
}
.dist-donut-area {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.dist-donut {
  position: relative;
  width: 11.25rem;
  height: 11.25rem;
  border-radius: 50%;
}
/* Trou central (innerRadius 60 / outerRadius 100 → inset 20%) */
.dist-donut::after {
  content: "";
  position: absolute;
  inset: 20%;
  background: #fff;
  border-radius: 50%;
}
.dist-legend {
  height: 2.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
}
.dist-legend li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  color: #374151;
}
.dist-dot {
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 50%;
  flex-shrink: 0;
}

/* Cartes catégories (maquette : bg-green-50 / border-green-200, badge OK, 2 stats) */
.cat-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
  margin-top: 1.25rem;
}
.cat-card {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 0.5rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  padding: 1rem;
  transition: box-shadow 0.2s;
}
.cat-card:hover {
  box-shadow: 0 4px 10px rgba(15, 23, 42, 0.08);
}
.cat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}
.cat-name {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}
.cat-dot {
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 50%;
  flex-shrink: 0;
}
.cat-label {
  font-weight: 600;
  color: #111827;
}
.cat-badge {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.125rem 0.5rem;
  border-radius: 0.25rem;
  background: #dcfce7;
  color: #15803d;
  border: 1px solid #86efac;
  white-space: nowrap;
}
.cat-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}
.cat-stat {
  padding: 0.5rem;
  text-align: center;
  background: rgba(255, 255, 255, 0.5);
  border-radius: 0.5rem;
}
.cat-stat-value {
  display: block;
  font-size: 1.25rem;
  font-weight: 700;
  color: #15803d;
}
.cat-stat-label {
  margin: 0.15rem 0 0;
  font-size: 0.75rem;
  color: #6b7280;
}
/* Bouton maquette (accent page : teal/vert #059669) — inerte, cf. commentaire template */
.cat-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #a7f3d0;
  background: transparent;
  color: #059669;
  border-radius: 0.375rem;
  font: inherit;
  font-size: 0.75rem;
}
.cat-btn i {
  font-size: 0.7rem;
}
.cat-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* Section SPFILE (view11) */
.spfile-row {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.75rem 0.875rem;
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 0.5rem;
}
.spfile-row i {
  color: #059669;
}
.spfile-path {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.82rem;
  color: #111827;
  word-break: break-all;
}

@media (max-width: 640px) {
  .content-card {
    padding: 1rem;
  }
}
</style>
