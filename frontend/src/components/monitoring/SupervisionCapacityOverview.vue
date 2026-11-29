<script setup lang="ts">
import { computed } from 'vue'
import { n, mbLabel, type TspaceRow } from '@/utils/capacityFormat'
import { classifyTablespace } from '@/utils/capacityClassify'

// Capacity tab — "Vue d'ensemble" (maquette 03_supervision_view.htm).
// Pane content, in maquette order:
//   1. monitoring alert (warn) / healthy alert (ok)
//   2. card "Distribution de l'utilisation de l'espace" + "Top 10" pill,
//      vertical bar chart (top 10 by usage) + 5-state legend
//   3. section #critical-tablespaces "État des tablespaces" with three card
//      grids: monitored (orange) / temporary (blue) / others (#autoextend-section)
// `summary` stays in the pane contract (the hero owns the global KPIs) but the
// maquette overview pane does not render a global summary card.
const props = defineProps<{
  hasReal: boolean
  summary: { total: number; used: number; free: number; pct: number }
  tablespaces: TspaceRow[]
  monCount: number
}>()
const emit = defineEmits<{ select: [ts: TspaceRow] }>()

type Tone = 'blue' | 'red' | 'orange' | 'yellow' | 'green'

/** Deynao zJ class for a row — TspaceRow carries the collector fields through its index signature. */
function clsOf(ts: TspaceRow) {
  return classifyTablespace({
    name: ts.name,
    used_pct: ts.pct,
    auto: ts.auto,
    space_remaining_mb: typeof ts.space_remaining_mb === 'number' ? ts.space_remaining_mb : null,
    can_grow: typeof ts.can_grow === 'boolean' ? ts.can_grow : null
  })
}

const isTemp = (ts: TspaceRow) => ts.type === 'Temporaire' || ts.name.toUpperCase().startsWith('TEMP')
const isWatched = (ts: TspaceRow) => {
  const c = clsOf(ts)
  return c.critical || c.monitoring
}
const isAuto = (ts: TspaceRow) => String(ts.auto ?? '').toUpperCase() === 'YES'

/** Card / bar colour: TEMP is always blue, then the zJ class (maquette legend order). */
function toneOf(ts: TspaceRow): Tone {
  if (isTemp(ts)) return 'blue'
  const c = clsOf(ts)
  if (c.critical) return 'red'
  if (c.monitoring) return 'orange'
  if (c.attention) return 'yellow'
  return 'green'
}

const statusIcon = (tone: Tone) =>
  tone === 'blue' || tone === 'green' ? 'pi-check-circle' : 'pi-exclamation-triangle'

/** Bar height / progress width, clamped to the 0–100 axis. */
const barH = (pct: number) => `${Math.max(0, Math.min(100, Number(pct) || 0))}%`

// Top 10 by descending usage — the maquette orders its bars the same way.
const top10 = computed(() => [...props.tablespaces].sort((a, b) => b.pct - a.pct).slice(0, 10))

const legend = [
  { tone: 'blue', label: 'TEMP (Temporaire)' },
  { tone: 'red', label: 'Action immédiate (urgence réelle)' },
  { tone: 'orange', label: 'Surveillance (avec autoextend)' },
  { tone: 'yellow', label: 'Attention' },
  { tone: 'green', label: 'Normal' }
] as const

const yTicks = [100, 75, 50, 25, 0]

// Three maquette blocks, always rendered so #autoextend-section keeps its scroll anchor.
const groups = computed(() => {
  const rows = props.tablespaces
  return [
    {
      key: 'watch',
      title: 'Tablespaces à surveiller (autoextend actif)',
      icon: 'pi-info-circle',
      tone: 'warn',
      rows: rows.filter((ts) => !isTemp(ts) && isWatched(ts)),
      empty: 'Aucun tablespace en surveillance.'
    },
    {
      key: 'temp',
      title: 'Tablespaces Temporaires',
      icon: 'pi-database',
      tone: 'info',
      rows: rows.filter(isTemp),
      empty: 'Aucun tablespace temporaire.'
    },
    {
      key: 'other',
      title: 'Autres tablespaces',
      icon: '',
      tone: 'plain',
      rows: rows.filter((ts) => !isTemp(ts) && !isWatched(ts)),
      empty: 'Aucun autre tablespace.'
    }
  ]
})
</script>

<template>
  <div class="tab-pane">
    <div v-if="hasReal && monCount > 0" class="alert warn"><i class="pi pi-exclamation-triangle"></i><div><strong>Tablespaces à surveiller</strong><p>{{ monCount }} tablespace(s) en usage élevé (&gt;90 %, ou &gt;85 % pour SYSTEM/SYSAUX) avec autoextend actif. Surveillance recommandée.</p></div></div>
    <div v-else-if="hasReal" class="alert ok"><i class="pi pi-check-circle"></i><div><strong>Capacité globale saine</strong><p>Aucun tablespace en usage élevé détecté lors de la dernière collecte.</p></div></div>

    <article class="content-card">
      <div class="card-head row">
        <h3>Distribution de l'utilisation de l'espace</h3>
        <span class="pill">Top 10</span>
      </div>
      <div v-if="hasReal && top10.length" class="dist">
        <div class="dist-plot">
          <div class="dist-grid" aria-hidden="true">
            <i v-for="t in yTicks" :key="t" :style="{ bottom: `${t}%` }"><em>{{ t }}%</em></i>
          </div>
          <div class="dist-cols">
            <div v-for="b in top10" :key="b.name" class="dist-col">
              <span class="dist-bar" :class="toneOf(b)" :style="{ height: barH(b.pct) }" :title="`${b.name} — ${n(b.pct, 2)} %`"></span>
            </div>
          </div>
          <div class="dist-labels">
            <span v-for="b in top10" :key="b.name">{{ b.name }}</span>
          </div>
        </div>
        <div class="dist-legend">
          <span v-for="l in legend" :key="l.label" class="dist-lg"><i :class="l.tone"></i>{{ l.label }}</span>
        </div>
      </div>
      <p v-else class="muted">Aucune donnée collectée.</p>
    </article>

    <section id="critical-tablespaces" class="ts-state">
      <h3 class="sec-head"><i class="pi pi-server" aria-hidden="true"></i>État des tablespaces</h3>
      <div
        v-for="g in groups"
        :key="g.key"
        :id="g.key === 'other' ? 'autoextend-section' : undefined"
        class="ts-block"
      >
        <h4 class="blk-head" :class="g.tone"><i v-if="g.icon" class="pi" :class="g.icon" aria-hidden="true"></i>{{ g.title }} ({{ g.rows.length }})</h4>
        <div v-if="g.rows.length" class="ts-grid">
          <div
            v-for="ts in g.rows"
            :key="ts.name"
            class="ts-wrap"
            title="Cliquer pour voir les détails"
            tabindex="0"
            role="button"
            @click="emit('select', ts)"
            @keydown.enter.prevent="emit('select', ts)"
          >
            <article class="ts-card" :class="`t-${toneOf(ts)}`">
              <div class="ts-top">
                <div class="ts-id">
                  <h4 class="ts-name" :title="ts.name">{{ ts.name }}</h4>
                  <span class="ts-auto" :class="{ off: !isAuto(ts) }">
                    <i class="pi" :class="isAuto(ts) ? 'pi-bolt' : 'pi-lock'" aria-hidden="true"></i>{{ isAuto(ts) ? 'Extension auto' : 'Sans extension' }}
                  </span>
                </div>
                <i class="pi ts-status" :class="statusIcon(toneOf(ts))" aria-hidden="true"></i>
              </div>
              <div class="ts-meter">
                <div
                  class="ts-bar"
                  role="progressbar"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  :aria-valuenow="ts.pct"
                  :aria-label="`Utilisation de ${ts.name}`"
                >
                  <span :style="{ width: barH(ts.pct) }"></span>
                </div>
                <div class="ts-figs">
                  <span>{{ n(ts.pct, 2) }}% utilisés</span>
                  <span>{{ mbLabel(ts.size_mb) }}</span>
                </div>
              </div>
            </article>
          </div>
        </div>
        <p v-else class="muted">{{ g.empty }}</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{margin-bottom:1rem}
.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:center}
.card-head h3{margin:0;font-size:1.2rem;color:#111827}
.muted{color:#6b7280;font-size:.82rem}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #e5e7eb;margin-bottom:1rem}
.alert.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}
.alert.ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}
.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}

.alert i{margin-top:.1rem}
.alert strong{font-size:.95rem}
.alert p{margin:.2rem 0 0;font-size:.86rem;line-height:1.5}

/* Distribution card (maquette: header + "Top 10" pill + bar chart + legend) */
.pill{display:inline-flex;align-items:center;padding:.125rem .5rem;border:1px solid #e5e7eb;border-radius:.25rem;background:#fff;color:#374151;font-size:.75rem;font-weight:600;white-space:nowrap}
.dist{display:flex;flex-direction:column;gap:1rem}
.dist-plot{position:relative;height:16rem}
.dist-grid{position:absolute;left:2.5rem;right:0;top:0;bottom:1.5rem;pointer-events:none}
.dist-grid i{position:absolute;left:0;right:0;border-top:1px dashed #eef2f7}
.dist-grid i em{position:absolute;left:-2.5rem;top:-.5rem;font-size:.65rem;color:#9ca3af;font-style:normal}
.dist-cols{position:absolute;left:2.5rem;right:0;top:0;bottom:1.5rem;display:flex;align-items:flex-end;gap:.5rem}
.dist-col{flex:1;min-width:0;display:flex;align-items:flex-end;justify-content:center;height:100%}
.dist-bar{display:block;width:65%;max-width:3rem;min-height:2px;border-radius:.25rem .25rem 0 0;transition:height .3s}
.dist-bar.blue{background:#3b82f6}
.dist-bar.red{background:#ef4444}
.dist-bar.orange{background:#f97316}
.dist-bar.yellow{background:#eab308}
.dist-bar.green{background:#22c55e}
.dist-labels{position:absolute;left:2.5rem;right:0;bottom:0;height:1.5rem;display:flex;gap:.5rem}
.dist-labels span{flex:1;min-width:0;text-align:center;font-size:.65rem;color:#6b7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dist-legend{display:flex;justify-content:center;flex-wrap:wrap;gap:1rem;font-size:.75rem;color:#374151}
.dist-lg{display:inline-flex;align-items:center;gap:.375rem}
.dist-lg i{display:inline-block;width:.75rem;height:.75rem;border-radius:.125rem}
.dist-lg i.blue{background:#3b82f6}
.dist-lg i.red{background:#ef4444}
.dist-lg i.orange{background:#f97316}
.dist-lg i.yellow{background:#eab308}
.dist-lg i.green{background:#22c55e}

/* État des tablespaces (maquette: h3 + 3 card grids) */
.ts-state{margin-top:1.5rem;scroll-margin-top:1.5rem}
.sec-head{display:flex;align-items:center;gap:.5rem;margin:0 0 1rem;font-size:1.125rem;font-weight:600;color:#111827}
.sec-head i{font-size:1.1rem;color:#4b5563}
.ts-block{margin-bottom:1.5rem;scroll-margin-top:1.5rem}
.ts-block:last-child{margin-bottom:0}
.blk-head{display:flex;align-items:center;gap:.5rem;margin:0 0 .75rem;font-size:.875rem;font-weight:500}
.blk-head.warn{color:#c2410c}
.blk-head.info{color:#1d4ed8}
.blk-head.plain{color:#374151}
.ts-grid{display:grid;grid-template-columns:1fr;gap:.75rem}
.ts-wrap{border-radius:.5rem;cursor:pointer}
.ts-wrap:focus-visible{outline:2px solid #f97316;outline-offset:2px}
.ts-card{background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 1px 2px rgba(15,23,42,.04);padding:1rem;transition:box-shadow .15s}
.ts-wrap:hover .ts-card{box-shadow:0 4px 10px rgba(15,23,42,.08)}
.ts-card.t-red{border-color:#fecaca}
.ts-card.t-orange{border-color:#fdba74}
.ts-card.t-yellow{border-color:#fde047}
.ts-top{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.5rem}
.ts-id{flex:1;min-width:0}
.ts-name{margin:0;font-size:.875rem;font-weight:500;color:#111827;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ts-auto{display:inline-flex;align-items:center;gap:.25rem;margin-top:.25rem;padding:.125rem .5rem;border:1px solid #e5e7eb;border-radius:.25rem;background:#fff;color:#374151;font-size:.75rem;font-weight:600}
.ts-auto i{font-size:.7rem}
.ts-auto.off{background:#f9fafb;color:#6b7280}
.ts-status{font-size:1rem}
.ts-card.t-red .ts-status{color:#dc2626}
.ts-card.t-orange .ts-status{color:#ea580c}
.ts-card.t-yellow .ts-status{color:#ca8a04}
.ts-card.t-blue .ts-status{color:#2563eb}
.ts-card.t-green .ts-status{color:#16a34a}
.ts-meter{display:flex;flex-direction:column;gap:.375rem}
.ts-bar{height:.5rem;background:#e5e7eb;border-radius:999px;overflow:hidden}
.ts-bar>span{display:block;height:100%;border-radius:999px;transition:width .3s}
.ts-card.t-red .ts-bar>span{background:#ef4444}
.ts-card.t-orange .ts-bar>span{background:#f97316}
.ts-card.t-yellow .ts-bar>span{background:#eab308}
.ts-card.t-blue .ts-bar>span{background:#3b82f6}
.ts-card.t-green .ts-bar>span{background:#22c55e}
.ts-figs{display:flex;justify-content:space-between;gap:.5rem;font-size:.75rem;color:#4b5563}

@media (max-width:640px){.two-col{grid-template-columns:1fr}.dist-plot{height:13rem}}
</style>
