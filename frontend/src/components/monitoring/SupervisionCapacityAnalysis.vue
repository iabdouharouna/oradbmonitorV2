<script setup lang="ts">
import { computed } from 'vue'
import { n, mbLabel, type TspaceRow } from '@/utils/capacityFormat'
import { classifyTablespace } from '@/utils/capacityClassify'

// Capacity tab — "Analyse" (maquette 03_supervision_view3.htm).
// Two stacked cards: "Répartition de l'espace" (groupement par type + Top 10
// par taille) and "Analyse de croissance" (autoextend, TEMP, recommandation).
const props = defineProps<{
  hasReal: boolean
  tablespaces: TspaceRow[]
}>()

// Legend tones of the maquette (Critique / Surveillance / Attention / Normal / TEMP).
type Tone = 'crit' | 'mon' | 'att' | 'ok' | 'temp'

/** Narrow a row to the classifier input: payload extras arrive as `unknown`. */
function classifiable(r: TspaceRow) {
  const used = r.used_pct
  const remaining = r.space_remaining_mb
  const grow = r.can_grow
  return {
    name: r.name,
    used_pct: typeof used === 'number' ? used : r.pct,
    auto: r.auto,
    space_remaining_mb: typeof remaining === 'number' ? remaining : null,
    can_grow: typeof grow === 'boolean' ? grow : null
  }
}

/** Deynao bar tone: TEMP first (never classified), then the zJ bands. */
function tone(r: TspaceRow): Tone {
  if (r.name.toUpperCase().startsWith('TEMP')) return 'temp'
  const c = classifyTablespace(classifiable(r))
  if (c.critical) return 'crit'
  if (c.monitoring) return 'mon'
  if (c.attention) return 'att'
  return 'ok'
}

function num(v: unknown): number {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

/** "17.03 / 17.08 GB" — one shared unit for the pair, as in the maquette. */
function sizePair(usedMb: unknown, sizeMb: unknown): string {
  const used = Number(usedMb)
  const size = Number(sizeMb)
  if (!Number.isFinite(used) || !Number.isFinite(size)) return '—'
  const gb = size >= 1024
  return `${n(used / (gb ? 1024 : 1), 2)} / ${n(size / (gb ? 1024 : 1), 2)} ${gb ? 'GB' : 'MB'}`
}

function barWidth(pct: number): string {
  if (!Number.isFinite(pct)) return '0%'
  return `${Math.min(Math.max(pct, 0), 100)}%`
}

/** MAXSIZE margin left for autoextend; "—" when the payload carries no value. */
function remainingLabel(r: TspaceRow): string {
  const v = r.space_remaining_mb
  return typeof v === 'number' && Number.isFinite(v) ? mbLabel(v) : '—'
}

interface TypeGroup {
  key: 'system' | 'user'
  label: string
  usedMb: number
  sizeMb: number
  pct: number
}

// Maquette groups everything that is not a user tablespace under "Espace
// système" (TEMP included — verified against the captured figures).
const typeGroups = computed<TypeGroup[]>(() => {
  const build = (key: TypeGroup['key'], label: string, members: TspaceRow[]): TypeGroup => {
    let usedMb = 0
    let sizeMb = 0
    for (const r of members) {
      usedMb += num(r.used_mb)
      sizeMb += num(r.size_mb)
    }
    const pct = sizeMb > 0 ? (usedMb / sizeMb) * 100 : 0
    return { key, label, usedMb, sizeMb, pct }
  }
  const user = props.tablespaces.filter((r) => String(r.type) === 'Utilisateur')
  const system = props.tablespaces.filter((r) => String(r.type) !== 'Utilisateur')
  return [build('system', 'Espace système', system), build('user', 'Espace utilisateur', user)]
})

const topRows = computed(() =>
  [...props.tablespaces].sort((a, b) => num(b.size_mb) - num(a.size_mb)).slice(0, 10)
)

// "à surveiller (autoextend actif)" = zJ monitoring + autoextend enabled,
// ordered by usage like the maquette (highest first).
const watchRows = computed(() =>
  props.tablespaces
    .filter((r) => classifyTablespace(classifiable(r)).monitoring && String(r.auto).toUpperCase() === 'YES')
    .sort((a, b) => num(b.pct) - num(a.pct))
)

const tempRows = computed(() =>
  props.tablespaces.filter((r) => r.name.toUpperCase().startsWith('TEMP'))
)
</script>

<template>
  <div class="tab-pane">
    <template v-if="hasReal">
      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-chart-pie" aria-hidden="true"></i>Répartition de l'espace</h3>
        </div>

        <div class="pane-block">
          <h4 class="sub-title">Par type de tablespace</h4>
          <div class="type-list">
            <div v-for="g in typeGroups" :key="g.key" class="type-card" :class="g.key">
              <div class="type-head">
                <span class="type-name">
                  <i class="pi" :class="g.key === 'system' ? 'pi-server' : 'pi-database'" aria-hidden="true"></i>
                  {{ g.label }}
                </span>
                <div class="type-figures">
                  <div class="type-used">{{ mbLabel(g.usedMb) }}</div>
                  <div class="type-total">sur {{ mbLabel(g.sizeMb) }}</div>
                </div>
              </div>
              <div class="bar">
                <div class="bar-fill" :class="g.pct >= 80 ? 'hot' : 'ok'" :style="{ width: barWidth(g.pct) }"></div>
              </div>
              <div class="type-pct">{{ n(g.pct, 1) }}% utilisé</div>
            </div>
          </div>
        </div>

        <div class="pane-block">
          <h4 class="sub-title">Top 10 tablespaces par taille</h4>
          <div class="legend">
            <span><i class="lg" style="background:#ef4444"></i>Critique</span>
            <span><i class="lg" style="background:#f97316"></i>Surveillance</span>
            <span><i class="lg" style="background:#eab308"></i>Attention</span>
            <span><i class="lg" style="background:#22c55e"></i>Normal</span>
            <span><i class="lg" style="background:#3b82f6"></i>TEMP (normal à 100%)</span>
          </div>
          <div class="top-list">
            <div v-for="(r, i) in topRows" :key="r.name" class="top-row">
              <div class="top-line">
                <span class="top-left">
                  <span class="rank">#{{ i + 1 }}</span>
                  <span class="tn">{{ r.name }}</span>
                </span>
                <span class="tv">{{ sizePair(r.used_mb, r.size_mb) }}</span>
              </div>
              <div class="bar sm">
                <div class="bar-fill" :class="tone(r)" :style="{ width: barWidth(r.pct) }"></div>
              </div>
            </div>
            <div v-if="topRows.length === 0" class="muted">Aucun tablespace collecté.</div>
          </div>
        </div>
      </article>

      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-chart-line" aria-hidden="true"></i>Analyse de croissance</h3>
        </div>

        <div class="alert info">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <p>
            Analyse basée sur l'utilisation actuelle et la configuration autoextend. Les tablespaces
            avec autoextend actif peuvent grandir automatiquement jusqu'à leur MAXSIZE.
          </p>
        </div>

        <div class="pane-block">
          <h4 class="sub-title orange">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            Tablespaces à surveiller (autoextend actif) ({{ watchRows.length }})
          </h4>
          <div class="watch-list">
            <div v-for="r in watchRows" :key="r.name" class="watch-card">
              <div class="watch-head">
                <span class="watch-name">{{ r.name }}</span>
                <span class="watch-badges">
                  <span class="pill auto">✓ Autoextend actif</span>
                  <span class="pill pct">{{ n(r.pct, 1) }}%</span>
                </span>
              </div>
              <div class="bar sm">
                <div class="bar-fill" :class="tone(r)" :style="{ width: barWidth(r.pct) }"></div>
              </div>
              <p class="watch-note">
                {{ remainingLabel(r) }} encore disponible grâce à l'autoextend. Surveiller la
                croissance et planifier une extension future.
              </p>
            </div>
            <div v-if="watchRows.length === 0" class="muted">Aucun tablespace en seuil de surveillance.</div>
          </div>
        </div>

        <div class="pane-block">
          <h4 class="sub-title blue">
            <i class="pi pi-database" aria-hidden="true"></i>
            Tablespaces temporaires (TEMP)
          </h4>
          <div class="alert info">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            <p>
              Les tablespaces TEMP se vident automatiquement après utilisation. Une utilisation
              élevée (même 100%) est normale et ne nécessite généralement pas d'action immédiate,
              sauf si TEMP reste bloqué à 100% pendant plusieurs jours (sessions zombies - requêtes
              tuées mais non libérées).
            </p>
          </div>
          <div class="temp-list">
            <div v-for="r in tempRows" :key="r.name" class="temp-row"><span class="temp-name">{{ r.name }}</span><span class="temp-val">- {{ n(r.pct, 1) }}% (normal pour TEMP)</span></div>
            <div v-if="tempRows.length === 0" class="muted">Aucun tablespace temporaire.</div>
          </div>
        </div>

        <div v-if="watchRows.length > 0" class="reco-box">
          <h4 class="reco-title">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            Recommandation globale
          </h4>
          <p class="reco-text">
            {{ watchRows.length }} tablespace(s) en surveillance : autoextend actif et marge
            disponible. L'échéancier détaillé par tablespace est dans l'onglet Recommandations.
          </p>
        </div>
      </article>
    </template>
    <div v-else class="muted">Aucune donnée collectée.</div>
  </div>
</template>

<style scoped>
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{margin-bottom:1rem}
.card-head h3{margin:0;font-size:1.2rem;color:#111827}
.muted{color:#6b7280;font-size:.82rem}
.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}

.card-head h3 i{margin-right:.5rem}
.pane-block{margin-bottom:1.25rem}
.pane-block:last-child{margin-bottom:0}
.sub-title{display:flex;align-items:center;gap:.5rem;margin:0 0 .75rem;font-size:.95rem;font-weight:600;color:#111827}
.sub-title.orange{color:#c2410c}
.sub-title.blue{color:#1d4ed8}

.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #e5e7eb;margin-bottom:1rem}
.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af;font-size:.875rem;line-height:1.5}
.alert.info i{color:#2563eb;margin-top:.15rem}
.alert p{margin:0}

.type-list{display:flex;flex-direction:column;gap:.75rem}
.type-card{padding:.75rem;border-radius:.5rem;border:1px solid #dbeafe;border-left:4px solid #3b82f6;background:#eff6ff}
.type-card.user{background:#f0fdf4;border-color:#dcfce7;border-left-color:#22c55e}
.type-head{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.5rem}
.type-name{display:flex;align-items:center;gap:.5rem;font-weight:500;font-size:.9rem;color:#1e3a8a}
.type-card.user .type-name{color:#14532d}
.type-figures{text-align:right}
.type-used{font-weight:600;font-size:.95rem;color:#1e3a8a}
.type-card.user .type-used{color:#14532d}
.type-total{font-size:.75rem;color:#1d4ed8}
.type-card.user .type-total{color:#15803d}
.type-pct{margin-top:.25rem;font-size:.75rem;text-align:right;color:#1d4ed8}
.type-card.user .type-pct{color:#15803d}

.bar{width:100%;height:.625rem;background:#e5e7eb;border-radius:999px;overflow:hidden}
.bar.sm{height:.5rem}
.bar-fill{height:100%;border-radius:999px;transition:width .3s}
.bar-fill.crit{background:#ef4444}
.bar-fill.mon{background:#f97316}
.bar-fill.att{background:#eab308}
.bar-fill.ok{background:#22c55e}
.bar-fill.temp{background:#3b82f6}
.bar-fill.hot{background:#eab308}

.legend{display:flex;flex-wrap:wrap;gap:1rem;margin-bottom:.75rem;font-size:.75rem;color:#4b5563}
.legend span{display:flex;align-items:center;gap:.375rem}
.legend .lg{display:block;width:.75rem;height:.75rem;border-radius:.25rem}

.top-list{display:flex;flex-direction:column;gap:.6rem}
.top-line{display:flex;align-items:center;justify-content:space-between;gap:.75rem;font-size:.875rem}
.top-left{display:flex;align-items:center;gap:.5rem;min-width:0}
.rank{color:#6b7280;font-size:.75rem}
.tn{font-weight:500;color:#111827;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tv{color:#374151;font-weight:500;white-space:nowrap}
.top-row .bar{margin-top:.375rem}

.watch-list{display:flex;flex-direction:column;gap:.75rem}
.watch-card{padding:.75rem;border:2px solid #fed7aa;background:rgba(255,247,237,.3);border-radius:.5rem}
.watch-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.5rem;margin-bottom:.5rem}
.watch-name{font-weight:500;color:#7c2d12}
.watch-badges{display:flex;align-items:center;gap:.5rem}
.pill{display:inline-flex;align-items:center;border-radius:.25rem;padding:.125rem .5rem;font-size:.75rem;font-weight:600}
.pill.auto{background:#dcfce7;color:#15803d;border:1px solid #86efac}
.pill.pct{background:#fff;color:#374151;border:1px solid #e5e7eb}
.watch-card .bar{margin-bottom:.5rem}
.watch-note{margin:0;font-size:.75rem;color:#9a3412;line-height:1.5}

.temp-list{display:flex;flex-direction:column;gap:.5rem}
.temp-row{padding:.5rem;border:1px solid #bfdbfe;background:rgba(239,246,255,.3);border-radius:.25rem;font-size:.875rem}
.temp-name{font-weight:500;color:#1e3a8a}
.temp-val{margin-left:.5rem;color:#1d4ed8}

.reco-box{padding:1rem;border:1px solid #e5e7eb;border-radius:.5rem;background:linear-gradient(to right,#f9fafb,#f3f4f6)}
.reco-title{display:flex;align-items:center;gap:.5rem;margin:0 0 .5rem;font-size:.9rem;font-weight:500;color:#111827}
.reco-title i{color:#2563eb}
.reco-text{margin:0;font-size:.875rem;color:#374151;line-height:1.5}

@media (max-width:640px){
  .type-head{flex-direction:column}
  .type-figures{text-align:left}
  .type-pct{text-align:left}
}
</style>
