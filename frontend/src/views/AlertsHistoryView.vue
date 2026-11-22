<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

type StatusFilter = 'all' | 'active' | 'resolved'
type Severity = 'critical' | 'warning' | 'info'
type Period = '24h' | '7d' | '30d' | 'all' | 'custom'

const { t } = useI18n()

const status = ref<StatusFilter>('all')
const search = ref('')
const selectedBase = ref('all')
const perPage = ref(25)
const severities = ref<Set<Severity>>(new Set())
const period = ref<Period>('all')
const showHelp = ref(false)

const bases = [{ value: 'all', label: t('alertsHistory.filters.allBases') }]

const filteredCount = computed(() => 0)
const activeCount = computed(() => 0)
const resolvedCount = computed(() => 0)

function toggleSeverity(s: Severity) {
  const next = new Set(severities.value)
  if (next.has(s)) next.delete(s)
  else next.add(s)
  severities.value = next
}

function resetFilters() {
  search.value = ''
  selectedBase.value = 'all'
  perPage.value = 25
  severities.value = new Set()
  period.value = 'all'
  status.value = 'all'
}
</script>

<template>
  <section class="alerts-page">
    <div class="alerts-container">
      <header class="page-head">
        <div>
          <div class="title-row">
            <i class="pi pi-bell title-icon" aria-hidden="true"></i>
            <h1>{{ t('alertsHistory.title') }}</h1>
          </div>
          <p class="subtitle">{{ t('alertsHistory.subtitle') }}</p>
        </div>
        <button type="button" class="btn-ghost" @click="showHelp = !showHelp">
          <i class="pi pi-question-circle"></i>
          <span>{{ t('alertsHistory.howItWorks') }}</span>
        </button>
      </header>

      <div v-if="showHelp" class="help-box">
        <p>{{ t('alertsHistory.helpText') }}</p>
      </div>

      <div class="status-row">
        <button type="button" class="status-tab" :class="{ active: status === 'all' }" @click="status = 'all'">{{ t('alertsHistory.status.all') }}</button>
        <button type="button" class="status-tab" :class="{ active: status === 'active' }" @click="status = 'active'">{{ t('alertsHistory.status.active') }}</button>
        <button type="button" class="status-tab" :class="{ active: status === 'resolved' }" @click="status = 'resolved'">{{ t('alertsHistory.status.resolved') }}</button>
        <div class="spacer"></div>
        <button type="button" class="btn-export" disabled :title="t('alertsHistory.exportTitle')">
          <i class="pi pi-download"></i><span>{{ t('alertsHistory.exportExcel') }}</span>
        </button>
        <button type="button" class="btn-ghost">
          <i class="pi pi-refresh"></i><span>{{ t('alertsHistory.refresh') }}</span>
        </button>
      </div>

      <div class="filters-panel">
        <div class="filters-row">
          <div class="search-wrap">
            <i class="pi pi-search"></i>
            <input v-model="search" class="search-input" type="text" :placeholder="t('alertsHistory.filters.search')" :aria-label="t('alertsHistory.filters.searchAria')">
          </div>
          <label class="inline-field">
            <span>{{ t('alertsHistory.filters.base') }}</span>
            <select v-model="selectedBase" class="select-input">
              <option v-for="b in bases" :key="b.value" :value="b.value">{{ b.label }}</option>
            </select>
          </label>
          <label class="inline-field">
            <span>{{ t('alertsHistory.filters.perPage') }}</span>
            <select v-model.number="perPage" class="select-input">
              <option :value="25">25</option>
              <option :value="50">50</option>
              <option :value="100">100</option>
            </select>
          </label>
        </div>

        <div class="filters-row wrap">
          <div class="chip-group">
            <span class="group-label">{{ t('alertsHistory.filters.severity') }}</span>
            <button type="button" class="chip" :class="{ active: severities.has('critical') }" :aria-pressed="severities.has('critical')" @click="toggleSeverity('critical')">{{ t('alertsHistory.severity.critical') }}</button>
            <button type="button" class="chip" :class="{ active: severities.has('warning') }" :aria-pressed="severities.has('warning')" @click="toggleSeverity('warning')">{{ t('alertsHistory.severity.warning') }}</button>
            <button type="button" class="chip" :class="{ active: severities.has('info') }" :aria-pressed="severities.has('info')" @click="toggleSeverity('info')">{{ t('alertsHistory.severity.info') }}</button>
          </div>
          <div class="chip-group">
            <span class="group-label">{{ t('alertsHistory.filters.period') }}</span>
            <button v-for="p in (['24h','7d','30d','all','custom'] as const)" :key="p" type="button" class="chip period" :class="{ active: period === p }" :aria-pressed="period === p" @click="period = p">
              {{ t(`alertsHistory.period.${p}`) }}
            </button>
          </div>
          <button type="button" class="btn-ghost ml-auto" @click="resetFilters">
            <i class="pi pi-undo"></i><span>{{ t('alertsHistory.reset') }}</span>
          </button>
        </div>
      </div>

      <div class="counts-row">
        <span class="count active"><i class="pi pi-wave-pulse"></i>{{ t('alertsHistory.counts.active', { count: activeCount }) }}</span>
        <span class="count resolved"><i class="pi pi-check-circle"></i>{{ t('alertsHistory.counts.resolved', { count: resolvedCount }) }}</span>
      </div>

      <div class="empty-state">
        <i class="pi pi-check-circle empty-icon"></i>
        <h2>{{ t('alertsHistory.empty.title') }}</h2>
        <p>{{ t('alertsHistory.empty.description') }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.alerts-page { min-height: 100%; background: #f3f4f6; }
.alerts-container { max-width: 72rem; margin: 0 auto; padding: 1.5rem; }
.page-head { display:flex; align-items:flex-start; justify-content:space-between; gap:1rem; margin-bottom:1.5rem; flex-wrap:wrap; }
.title-row { display:flex; align-items:center; gap:.5rem; margin-bottom:.375rem; }
.title-icon { color:#ea580c; font-size:1.1rem; }
h1 { margin:0; font-size:1.25rem; font-weight:700; color:#111827; }
.subtitle { margin:0; font-size:.875rem; color:#6b7280; }
.btn-ghost, .btn-export, .status-tab, .chip { font: inherit; cursor:pointer; transition:all .2s; }
.btn-ghost { display:inline-flex; align-items:center; gap:.375rem; padding:.375rem .75rem; font-size:.875rem; color:#4b5563; background:#fff; border:1px solid #e5e7eb; border-radius:.375rem; }
.btn-ghost:hover { background:#f9fafb; border-color:#fdba74; }
.btn-export { display:inline-flex; align-items:center; gap:.375rem; padding:.375rem .75rem; font-size:.875rem; color:#c2410c; background:#fff7ed; border:1px solid #fed7aa; border-radius:.375rem; }
.btn-export:disabled { opacity:.5; cursor:not-allowed; }
.help-box { background:#fff7ed; border:1px solid #fed7aa; color:#9a3412; border-radius:.5rem; padding:.75rem 1rem; font-size:.875rem; margin-bottom:1rem; }
.status-row { display:flex; align-items:center; gap:.5rem; margin-bottom:1rem; flex-wrap:wrap; }
.status-tab { padding:.375rem .75rem; font-size:.875rem; border-radius:.375rem; border:1px solid #e5e7eb; background:#fff; color:#4b5563; }
.status-tab.active { background:#fff7ed; border-color:#fdba74; color:#c2410c; font-weight:600; }
.spacer { flex:1; }
.filters-panel { background:#fff; border:1px solid #e5e7eb; border-radius:.75rem; padding:.75rem; margin-bottom:1rem; box-shadow:0 1px 2px rgba(0,0,0,.04); display:flex; flex-direction:column; gap:.75rem; }
.filters-row { display:flex; align-items:center; gap:.75rem; }
.filters-row.wrap { flex-wrap:wrap; }
.search-wrap { position:relative; flex:1; min-width:14rem; }
.search-wrap i { position:absolute; left:.625rem; top:50%; transform:translateY(-50%); color:#9ca3af; font-size:.875rem; }
.search-input { width:100%; padding:.375rem .75rem .375rem 2rem; font-size:.875rem; border:1px solid #e5e7eb; border-radius:.375rem; outline:none; }
.search-input:focus, .select-input:focus { border-color:#fdba74; box-shadow:0 0 0 2px rgba(254,215,170,.5); }
.inline-field { display:inline-flex; align-items:center; gap:.375rem; font-size:.875rem; color:#4b5563; }
.inline-field span { color:#6b7280; }
.select-input { padding:.375rem .5rem; font-size:.875rem; border:1px solid #e5e7eb; border-radius:.375rem; background:#fff; color:#374151; }
.chip-group { display:inline-flex; align-items:center; gap:.375rem; flex-wrap:wrap; }
.group-label { font-size:.7rem; text-transform:uppercase; letter-spacing:.05em; color:#9ca3af; margin-right:.125rem; }
.chip { padding:.25rem .625rem; font-size:.75rem; border-radius:999px; border:1px solid #e5e7eb; background:#fff; color:#4b5563; }
.chip.period { border-radius:.375rem; }
.chip.active { background:#fff7ed; border-color:#fdba74; color:#c2410c; font-weight:600; }
.ml-auto { margin-left:auto; }
.counts-row { display:flex; align-items:center; gap:1rem; margin-bottom:.75rem; font-size:.875rem; }
.count { display:inline-flex; align-items:center; gap:.375rem; }
.count.active { color:#b45309; }
.count.resolved { color:#15803d; }
.count i { font-size:.85rem; }
.empty-state { background:#fff; border:1px solid #e5e7eb; border-radius:.75rem; padding:3rem 1.5rem; text-align:center; }
.empty-icon { font-size:2.5rem; color:#4ade80; margin-bottom:.75rem; }
.empty-state h2 { margin:0 0 .25rem; font-size:1.125rem; font-weight:600; color:#1f2937; }
.empty-state p { margin:0; font-size:.875rem; color:#6b7280; }
@media (max-width: 900px) { .filters-row { flex-wrap:wrap; } .spacer { display:none; } }
@media (max-width: 640px) { .alerts-container { padding:1rem; } .ml-auto { margin-left:0; } }
</style>
