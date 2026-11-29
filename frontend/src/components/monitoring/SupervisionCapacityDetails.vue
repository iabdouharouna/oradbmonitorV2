<script setup lang="ts">
import { computed, ref } from 'vue'
import { n, mbLabel, type TspaceRow } from '@/utils/capacityFormat'
import { classifyTablespace } from '@/utils/capacityClassify'

// Capacity tab — "Détails" (maquette 03_supervision_view2.htm, section
// « Tous les tablespaces »). The detail modal itself lives in SupervisionCapacity
// (shared overlay): rows only emit `select`.
const props = defineProps<{
  hasReal: boolean
  summary: { total: number; used: number }
  tablespaces: TspaceRow[]
}>()
const emit = defineEmits<{ select: [ts: TspaceRow] }>()

/** Usage at or above this percentage counts as "critique" for the toolbar switch. */
const CRITICAL_PCT = 85

type SortKey = 'name' | 'type' | 'pct' | 'size_mb'
type Tone = 'blue' | 'green' | 'orange' | 'red'

const search = ref('')
const onlyCritical = ref(false)
// Maquette default order = utilisation descending (chevron shown on "Utilisation").
const sortKey = ref<SortKey>('pct')
const sortDir = ref<'asc' | 'desc'>('desc')

/** TEMP is never classified (Deynao zJ) and always renders with the blue tier. */
function isTemp(ts: TspaceRow): boolean {
  return ts.name.toUpperCase().startsWith('TEMP') || ts.type === 'Temporaire'
}

function autoOn(ts: TspaceRow): boolean {
  return String(ts.auto).toUpperCase() === 'YES'
}

/**
 * Usage tiers from the maquette: TEMP blue, healthy green, elevated orange,
 * critical red. The red tier comes from the Deynao classifier rather than a raw
 * `pct >= 95` cut — the maquette paints SYSTEM at 99.21% orange because it is
 * still autoextensible with a large MAXSIZE margin.
 */
function tone(ts: TspaceRow): Tone {
  if (isTemp(ts)) return 'blue'
  const cls = classifyTablespace({
    name: ts.name,
    used_pct: ts.pct,
    auto: ts.auto,
    space_remaining_mb: typeof ts.space_remaining_mb === 'number' ? ts.space_remaining_mb : null,
    can_grow: typeof ts.can_grow === 'boolean' ? ts.can_grow : null
  })
  if (cls.critical) return 'red'
  if (cls.monitoring || cls.attention) return 'orange'
  return 'green'
}

function barWidth(ts: TspaceRow): string {
  const pct = Number.isFinite(ts.pct) ? Math.min(100, Math.max(0, ts.pct)) : 0
  return `${pct}%`
}

/** Remaining growth headroom (dba_data_files MAXSIZE margin), "—" when uncollected. */
function growthLabel(ts: TspaceRow): string {
  const remaining = ts.space_remaining_mb
  if (typeof remaining !== 'number' || !Number.isFinite(remaining)) return '—'
  return mbLabel(remaining)
}

/** Tooltip of the "Extension auto" cell — exact Deynao wording. */
function autoTitle(ts: TspaceRow): string {
  const on = autoOn(ts)
  const statut = !isTemp(ts) && ts.pct > CRITICAL_PCT ? 'Surveillance - >10GB' : 'Normal'
  return `${on ? '✓' : '✗'} Extension auto ${on ? 'Activée' : 'Désactivée'}\nCroissance disponible: ${growthLabel(ts)}\nStatut: ${statut}`
}

function sortBy(key: SortKey): void {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
    return
  }
  sortKey.value = key
  sortDir.value = key === 'pct' || key === 'size_mb' ? 'desc' : 'asc'
}

const sortedRows = computed<TspaceRow[]>(() => {
  const rows = [...props.tablespaces]
  const dir = sortDir.value === 'asc' ? 1 : -1
  const key = sortKey.value
  return rows.sort((a, b) => {
    const av = a[key]
    const bv = b[key]
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
    return String(av).localeCompare(String(bv)) * dir
  })
})

const visibleRows = computed<TspaceRow[]>(() => {
  const query = search.value.trim().toLowerCase()
  return sortedRows.value.filter((ts) => {
    if (onlyCritical.value && ts.pct < CRITICAL_PCT) return false
    if (!query) return true
    return ts.name.toLowerCase().includes(query) || ts.type.toLowerCase().includes(query)
  })
})
</script>

<template>
  <div class="tab-pane">
    <article class="content-card">
      <div class="card-head row">
        <div class="head-left">
          <h3>Tous les tablespaces</h3>
          <span class="count-pill">{{ visibleRows.length }} / {{ tablespaces.length }}</span>
        </div>
        <div class="toolbar" v-if="hasReal">
          <div class="search-box">
            <i class="pi pi-search" aria-hidden="true"></i>
            <input v-model="search" type="text" placeholder="Rechercher" aria-label="Rechercher" />
          </div>
          <div class="filter-box">
            <i class="pi pi-filter" aria-hidden="true"></i>
            <label for="critical-filter-toggle">Critiques uniquement</label>
            <button
              id="critical-filter-toggle"
              type="button"
              role="switch"
              :aria-checked="onlyCritical ? 'true' : 'false'"
              class="switch"
              :class="{ on: onlyCritical }"
              @click="onlyCritical = !onlyCritical"
            >
              <span class="thumb"></span>
            </button>
          </div>
        </div>
      </div>

      <div class="table-wrap" v-if="hasReal">
        <table class="data-table">
          <thead>
            <tr>
              <th class="col-left">
                <button type="button" class="th-btn" @click="sortBy('name')">
                  Tablespace
                  <i v-if="sortKey === 'name'" class="pi" :class="sortDir === 'asc' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
                </button>
              </th>
              <th class="col-left">
                <button type="button" class="th-btn" @click="sortBy('type')">
                  Type
                  <i v-if="sortKey === 'type'" class="pi" :class="sortDir === 'asc' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
                </button>
              </th>
              <th class="col-left">
                <button type="button" class="th-btn" @click="sortBy('pct')">
                  Utilisation
                  <i v-if="sortKey === 'pct'" class="pi" :class="sortDir === 'asc' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
                </button>
              </th>
              <th class="col-right">
                <button type="button" class="th-btn" @click="sortBy('size_mb')">
                  Alloué
                  <i v-if="sortKey === 'size_mb'" class="pi" :class="sortDir === 'asc' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
                </button>
              </th>
              <th class="col-right">Utilisé</th>
              <th class="col-right">Libre</th>
              <th class="col-center">
                <span class="th-tip" title="Tablespaces avec extension automatique activée">Extension auto</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="ts in visibleRows"
              :key="ts.name"
              class="clickable"
              @click="emit('select', ts)"
            >
              <td class="col-name">{{ ts.name }}</td>
              <td><span class="type-badge" :class="{ temp: isTemp(ts) }">{{ ts.type }}</span></td>
              <td>
                <div class="usage">
                  <div class="bar"><div class="bar-fill" :class="tone(ts)" :style="{ width: barWidth(ts) }"></div></div>
                  <span class="pct" :class="tone(ts)">{{ n(ts.pct, 2) }}%</span>
                </div>
              </td>
              <td class="num">{{ mbLabel(ts.size_mb) }}</td>
              <td class="num">{{ mbLabel(ts.used_mb) }}</td>
              <td class="num">{{ mbLabel(ts.free_mb) }}</td>
              <td class="col-center">
                <div class="auto-cell" :title="autoTitle(ts)">
                  <i class="pi auto-icon" :class="autoOn(ts) ? 'pi-plus-circle' : 'pi-minus-circle'" aria-hidden="true"></i>
                  <span class="auto-badge" :class="autoOn(ts) ? 'on' : 'off'">{{ growthLabel(ts) }}</span>
                </div>
              </td>
            </tr>
            <tr v-if="visibleRows.length === 0">
              <td colspan="7" class="muted empty-cell">Aucun tablespace ne correspond à la recherche.</td>
            </tr>
          </tbody>
        </table>
        <div class="table-foot">
          <span>Affichage de {{ visibleRows.length }} sur {{ tablespaces.length }} tablespaces</span>
          <span>Total alloué: {{ mbLabel(summary.total) }} |Total utilisé: {{ mbLabel(summary.used) }}</span>
        </div>
      </div>
      <div v-else class="muted">Aucune donnée collectée.</div>
    </article>
  </div>
</template>

<style scoped>
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{margin-bottom:1rem}
.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:center}
.card-head h3{margin:0;font-size:1.2rem;color:#111827}
.muted{color:#6b7280;font-size:.82rem}

/* --- header : titre + compteur + barre d'outils (maquette) --- */
.head-left{display:flex;align-items:center;gap:.75rem}
.count-pill{display:inline-flex;align-items:center;padding:.15rem .5rem;border:1px solid #e5e7eb;border-radius:.375rem;background:#fff;color:#374151;font-size:.72rem;font-weight:600}
.toolbar{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center}
.search-box{position:relative}
.search-box .pi-search{position:absolute;left:.75rem;top:50%;transform:translateY(-50%);color:#9ca3af;font-size:.9rem;pointer-events:none}
.search-box input{width:16rem;max-width:100%;padding:.5rem 2.5rem .5rem 2.5rem;border:1px solid #d1d5db;border-radius:.5rem;background:#fff;font-size:.875rem;color:#111827;transition:border-color .15s,box-shadow .15s}
.search-box input::placeholder{color:#9ca3af}
.search-box input:focus{outline:none;border-color:#3b82f6;box-shadow:0 0 0 2px rgba(59,130,246,.35)}
.filter-box{display:flex;align-items:center;gap:.5rem;padding:.5rem 1rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.5rem}
.filter-box .pi-filter{color:#6b7280;font-size:.9rem}
.filter-box label{font-size:.875rem;font-weight:500;color:#374151;cursor:pointer;user-select:none}
.switch{position:relative;display:inline-flex;align-items:center;width:2.75rem;height:1.5rem;border:0;border-radius:999px;background:#d1d5db;cursor:pointer;transition:background .2s;padding:0}
.switch.on{background:#2563eb}
.switch .thumb{display:inline-block;width:1rem;height:1rem;margin-left:.25rem;border-radius:999px;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.25);transition:transform .2s}
.switch.on .thumb{transform:translateX(1.25rem)}

/* --- tableau --- */
.table-wrap{overflow:auto;border:1px solid #e5e7eb;border-radius:.5rem}
.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table tbody tr:hover{background:#f9fafb}
.data-table th,.data-table td{padding:.75rem 1rem;border-bottom:1px solid #e5e7eb;white-space:nowrap}
.data-table thead th{background:#f9fafb;font-size:.8rem;font-weight:600;color:#374151}
.col-left{text-align:left}
.col-right{text-align:right}
.col-center{text-align:center}
.th-btn{display:inline-flex;align-items:center;gap:.25rem;border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer;transition:color .15s}
.th-btn:hover{color:#2563eb}
.th-btn .pi{font-size:.75rem}
.th-tip{cursor:help}
.data-table td.col-name{font-weight:500;color:#111827}
.data-table td.num{text-align:right;font-variant-numeric:tabular-nums}
.data-table tbody tr:last-child td{border-bottom:0}
.data-table tr.clickable{cursor:pointer;transition:background .15s}
.data-table tr.clickable:hover{background:#f9fafb}
.empty-cell{text-align:center;padding:1.25rem 1rem}

/* --- badges de type --- */
.type-badge{display:inline-flex;padding:.15rem .5rem;border:1px solid #e5e7eb;border-radius:.375rem;background:#fff;color:#374151;font-size:.72rem;font-weight:600}
.type-badge.temp{border-color:#93c5fd;color:#1d4ed8}

/* --- utilisation : barre + pourcentage par palier --- */
.usage{display:flex;align-items:center;gap:.5rem}
.bar{width:5rem;height:.5rem;border-radius:999px;background:#e5e7eb;overflow:hidden;flex:none}
.bar-fill{height:100%;border-radius:999px;transition:width .3s}
.bar-fill.blue{background:#3b82f6}
.bar-fill.green{background:#22c55e}
.bar-fill.orange{background:#f97316}
.bar-fill.red{background:#ef4444}
.pct{font-size:.875rem;font-weight:500}
.pct.blue{color:#2563eb}
.pct.green{color:#16a34a}
.pct.orange{color:#ea580c}
.pct.red{color:#dc2626}

/* --- colonne « Extension auto » --- */
.auto-cell{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;cursor:help}
.auto-icon{font-size:1rem}
.auto-icon.pi-plus-circle{color:#16a34a}
.auto-icon.pi-minus-circle{color:#dc2626}
.auto-badge{display:inline-flex;padding:.15rem .5rem;border-radius:.375rem;font-size:.72rem;font-weight:600}
.auto-badge.on{background:#dcfce7;color:#15803d}
.auto-badge.off{background:#fee2e2;color:#b91c1c}

/* --- pied de tableau --- */
.table-foot{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:0 .5rem;font-size:.875rem;color:#6b7280}
</style>
