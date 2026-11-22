<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Dialog from 'primevue/dialog'
import Tag from 'primevue/tag'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Message from 'primevue/message'
import Dropdown from 'primevue/dropdown'
import Checkbox from 'primevue/checkbox'

import { useUiState } from '@/composables/useUiState'
import {
  collectTargetMonitoring,
  createTarget,
  listLatestStates,
  listTargets,
  testTargetConnection,
  testSavedTargetConnection
} from '@/services/api'
import type {
  LatestTargetState,
  SupervisionTargetView,
  TargetConnectionTestResponse,
  TargetCreateRequest,
  TargetSummary
} from '@/types/api'

type ViewMode = 'cards' | 'table'

interface EnrollmentForm {
  name: string
  host: string
  port: number
  service_name: string
  username: string
  password: string
  environment: string | null
  as_sysdba: boolean
  description: string
  keep_in_inventory: boolean
}

const { t } = useI18n()
const router = useRouter()
const ui = useUiState()

const targets = ref<TargetSummary[]>([])
const latestStates = ref<LatestTargetState[]>([])
const viewMode = ref<ViewMode>('cards')
const search = ref('')
const envFilter = ref<string | null>(null)
const supervisionModeFilter = ref<'all' | 'auto' | 'on_demand'>('all')
const refreshing = ref(false)
const collectingId = ref<string | null>(null)
const testingSavedId = ref<string | null>(null)

const enrollmentVisible = ref(false)
const testingEnrollment = ref(false)
const savingEnrollment = ref(false)
const enrollmentError = ref<string | null>(null)
const enrollmentTestResult = ref<TargetConnectionTestResponse | null>(null)
const showAccountHelp = ref(false)
const enrollmentForm = reactive<EnrollmentForm>(defaultEnrollmentForm())

function defaultEnrollmentForm(): EnrollmentForm {
  return {
    name: '',
    host: '',
    port: 1521,
    service_name: '',
    username: '',
    password: '',
    environment: null,
    as_sysdba: false,
    description: '',
    keep_in_inventory: true
  }
}

function resetEnrollmentForm(): void {
  Object.assign(enrollmentForm, defaultEnrollmentForm())
  enrollmentError.value = null
  enrollmentTestResult.value = null
  showAccountHelp.value = false
}

function normalizeStatus(value?: string | null): 'auto' | 'on_demand' | 'disabled' {
  const v = (value || '').toLowerCase()
  if (['auto', 'automatic', 'enabled', 'surveillée auto', 'surveillee auto', 'ok', 'warning', 'error'].includes(v)) return 'auto'
  if (['disabled', 'inactive'].includes(v)) return 'disabled'
  return 'on_demand'
}

function normalizeCollecte(value?: string | null): string {
  const v = (value || '').toLowerCase()
  if (['manual', 'manual_only', 'on_demand'].includes(v)) return 'manual_only'
  if (['not_configured', 'disabled'].includes(v)) return 'not_configured'
  if (['pending', 'running'].includes(v)) return 'pending'
  return v || 'unknown'
}

function toView(row: TargetSummary, state?: LatestTargetState): SupervisionTargetView {
  return {
    id: row.id,
    name: row.name,
    host: row.host,
    port: row.port,
    service_name: row.service_name,
    username: row.username,
    environment: row.environment ?? null,
    as_sysdba: row.as_sysdba ?? false,
    supervision_status: state?.supervision_status ?? row.supervision_status ?? row.last_test_status ?? row.status ?? 'on_demand',
    collecte_status: state?.collecte_status ?? row.collecte_status ?? 'manual_only',
    last_collected_at: state?.last_collected_at ?? null,
    last_checked_at: state?.last_checked_at ?? row.last_checked_at ?? row.last_tested_at ?? null,
    score: state?.score ?? row.score ?? null,
    score_label: state?.score === null || state?.score === undefined ? '—' : String(state.score),
    status_source: state?.status_source ?? 'api',
    last_test_status: row.last_test_status ?? null,
    last_tested_at: row.last_tested_at ?? null,
    last_test_error: row.last_test_error ?? (typeof state?.latest_snapshot === 'object' && state?.latest_snapshot && 'error' in state.latest_snapshot ? String((state.latest_snapshot as any).error?.message ?? '') || null : null)
  }
}

const mergedRows = computed<SupervisionTargetView[]>(() => {
  const byId = new Map(latestStates.value.map((s) => [s.target_id, s]))
  return targets.value.map((row) => toView(row, byId.get(row.id)))
})

const counts = computed(() => {
  const rows = mergedRows.value
  const byEnv = { all: rows.length, prod: 0, test: 0, dev: 0, other: 0 }
  let auto = 0
  let onDemand = 0
  for (const row of rows) {
    const env = (row.environment || '').toLowerCase()
    if (env === 'prod' || env === 'production') byEnv.prod += 1
    else if (env === 'test') byEnv.test += 1
    else if (env === 'dev' || env === 'development') byEnv.dev += 1
    else byEnv.other += 1
    const mode = normalizeStatus(row.supervision_status)
    if (mode === 'auto') auto += 1
    else if (mode === 'on_demand') onDemand += 1
  }
  return { ...byEnv, auto, onDemand }
})

const filteredRows = computed(() => {
  const q = search.value.trim().toLowerCase()
  return mergedRows.value.filter((row) => {
    const matchesQuery = !q || [row.name, row.host, row.service_name, row.username, row.environment ?? '']
      .some((v) => String(v).toLowerCase().includes(q))
    const env = (row.environment || '').toLowerCase()
    const envKey = env === 'production' ? 'prod' : env === 'development' ? 'dev' : env
    const matchesEnv = !envFilter.value || envKey === envFilter.value
    const mode = normalizeStatus(row.supervision_status)
    const matchesMode = supervisionModeFilter.value === 'all' || supervisionModeFilter.value === mode
    return matchesQuery && matchesEnv && matchesMode
  })
})

function setEnvFilter(value: string | null): void {
  envFilter.value = envFilter.value === value ? null : value
}

function resetFilters(): void {
  envFilter.value = null
  supervisionModeFilter.value = 'all'
  search.value = ''
}

function setModeFilter(mode: 'auto' | 'on_demand'): void {
  supervisionModeFilter.value = supervisionModeFilter.value === mode ? 'all' : mode
}

function envLabel(env?: string | null): string {
  const v = (env || '').toLowerCase()
  if (v === 'production' || v === 'prod') return 'PROD'
  if (v === 'test') return 'TEST'
  if (v === 'development' || v === 'dev') return 'DEV'
  return (env || 'N/A').toUpperCase()
}

function envChipClass(env?: string | null): string {
  const v = (env || '').toLowerCase()
  if (v === 'production' || v === 'prod') return 'env-prod'
  if (v === 'test') return 'env-test'
  if (v === 'development' || v === 'dev') return 'env-dev'
  return 'env-default'
}

function supervisionLabel(status?: string | null): string {
  const mode = normalizeStatus(status)
  if (mode === 'auto') return t('supervision.status.auto')
  if (mode === 'disabled') return t('supervision.status.disabled')
  return t('supervision.status.onDemand')
}

function supervisionSeverity(status?: string | null): 'success' | 'secondary' | 'danger' {
  const mode = normalizeStatus(status)
  if (mode === 'auto') return 'success'
  if (mode === 'disabled') return 'danger'
  return 'secondary'
}

function supervisionDotClass(status?: string | null): string {
  const mode = normalizeStatus(status)
  if (mode === 'auto') return 'dot-auto'
  if (mode === 'disabled') return 'dot-disabled'
  return 'dot-demand'
}

function formatRelative(value?: string | null): string {
  if (!value) return t('supervision.fields.usedJustNow')
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const diffMs = Date.now() - date.getTime()
  const min = Math.max(0, Math.floor(diffMs / 60000))
  if (min < 1) return t('supervision.fields.usedJustNow')
  if (min < 60) return `il y a ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `il y a ${h} h`
  const d = Math.floor(h / 24)
  return `il y a ${d} j`
}

async function loadData(options?: { silent?: boolean }): Promise<void> {
  const silent = options?.silent ?? false
  if (!silent) ui.setLoading(t('supervision.loading'))
  try {
    const [targetRows, stateRows] = await Promise.all([listTargets(), listLatestStates()])
    targets.value = targetRows
    latestStates.value = stateRows
    if (filteredRows.value.length === 0) ui.setEmpty()
    else ui.setSuccess()
  } catch (error) {
    ui.setError(error instanceof Error ? error.message : t('common.error'))
  } finally {
    refreshing.value = false
  }
}

async function refreshAll(): Promise<void> {
  refreshing.value = true
  await loadData({ silent: true })
}

async function openDashboard(targetId: string): Promise<void> {
  collectingId.value = targetId
  try {
    await router.push({ name: 'supervision-collect', params: { targetId } })
  } finally {
    collectingId.value = null
  }
}

async function runSavedTest(targetId: string): Promise<void> {
  testingSavedId.value = targetId
  try {
    await testSavedTargetConnection(targetId)
  } finally {
    testingSavedId.value = null
    await loadData({ silent: true })
  }
}

function openEnrollment(): void {
  resetEnrollmentForm()
  enrollmentVisible.value = true
}

function validateEnrollment(requirePassword = true): string | null {
  if (!enrollmentForm.name.trim()) return t('supervision.enrollment.errors.nameRequired')
  if (!enrollmentForm.host.trim()) return t('supervision.enrollment.errors.hostRequired')
  if (!enrollmentForm.service_name.trim()) return t('supervision.enrollment.errors.serviceRequired')
  if (!enrollmentForm.username.trim()) return t('supervision.enrollment.errors.usernameRequired')
  if (requirePassword && !enrollmentForm.password) return t('supervision.enrollment.errors.passwordRequired')
  if (!enrollmentForm.port || enrollmentForm.port < 1 || enrollmentForm.port > 65535) return t('supervision.enrollment.errors.portInvalid')
  return null
}

async function onTestEnrollment(): Promise<void> {
  const err = validateEnrollment(true)
  if (err) { enrollmentError.value = err; return }
  enrollmentError.value = null
  enrollmentTestResult.value = null
  testingEnrollment.value = true
  try {
    enrollmentTestResult.value = await testTargetConnection({
      host: enrollmentForm.host.trim(),
      port: enrollmentForm.port,
      service_name: enrollmentForm.service_name.trim(),
      username: enrollmentForm.username.trim(),
      password: enrollmentForm.password,
      as_sysdba: enrollmentForm.as_sysdba
    })
  } catch (e) {
    enrollmentError.value = e instanceof Error ? e.message : t('supervision.enrollment.testFailed')
  } finally {
    testingEnrollment.value = false
  }
}

async function onSaveEnrollment(): Promise<void> {
  const err = validateEnrollment(true)
  if (err) { enrollmentError.value = err; return }
  enrollmentError.value = null
  savingEnrollment.value = true
  try {
    const payload: TargetCreateRequest = {
      name: enrollmentForm.name.trim(),
      host: enrollmentForm.host.trim(),
      port: enrollmentForm.port,
      service_name: enrollmentForm.service_name.trim(),
      username: enrollmentForm.username.trim(),
      password: enrollmentForm.password,
      environment: enrollmentForm.environment,
      as_sysdba: enrollmentForm.as_sysdba,
      description: enrollmentForm.description.trim() || null,
      keep_in_inventory: enrollmentForm.keep_in_inventory
    }
    await createTarget(payload)
    enrollmentVisible.value = false
    resetEnrollmentForm()
    await loadData({ silent: true })
  } catch (e) {
    enrollmentError.value = e instanceof Error ? e.message : t('supervision.enrollment.saveFailed')
  } finally {
    savingEnrollment.value = false
  }
}

onMounted(() => { void loadData() })
</script>

<template>
  <section class="supervision-page" aria-label="supervision-page">
    <header class="page-header">
      <div class="page-header-main">
        <div class="page-title-wrap">
          <div class="page-title-icon" aria-hidden="true"><i class="pi pi-box"></i></div>
          <h1 class="page-title">{{ t('supervision.title') }}</h1>
        </div>
        <div class="header-actions">
          <Button class="btn-new" :label="t('supervision.actions.newConnection')" icon="pi pi-plus" @click="openEnrollment" />
        </div>
      </div>
      <div class="summary-bar">
        <button type="button" class="summary-chip" :class="{ active: !envFilter && supervisionModeFilter === 'all' }" :title="t('supervision.filters.allTitle')" @click="resetFilters">
          <i class="pi pi-box"></i><span>{{ t('supervision.summary.park') }}: {{ counts.all }}</span>
        </button>
        <span class="summary-sep" aria-hidden="true">|</span>
        <button type="button" class="summary-chip" :class="{ active: supervisionModeFilter === 'auto' }" :title="t('supervision.filters.autoTitle')" @click="setModeFilter('auto')">
          <i class="pi pi-wifi"></i><span>{{ t('supervision.summary.auto') }}: {{ counts.auto }}</span>
        </button>
        <span class="summary-sep" aria-hidden="true">|</span>
        <span class="summary-chip static"><i class="pi pi-clock"></i><span>{{ t('supervision.summary.onDemand') }}: {{ counts.onDemand }}</span></span>
      </div>
    </header>

    <div class="toolbar-sticky">
      <div class="toolbar-row">
        <div class="search-wrap">
          <i class="pi pi-search search-icon" aria-hidden="true"></i>
          <InputText v-model="search" class="search-input" :placeholder="t('supervision.filters.search')" />
        </div>

        <div class="chip-group" role="group" :aria-label="t('supervision.filters.environment')">
          <button type="button" class="filter-chip all" :class="{ active: !envFilter }" @click="setEnvFilter(null)">
            <span>{{ t('supervision.filters.all') }}</span><span class="count" :class="{ active: !envFilter }">{{ counts.all }}</span>
          </button>
          <button type="button" class="filter-chip prod" :class="{ active: envFilter === 'prod' }" @click="setEnvFilter('prod')">
            <span>{{ t('supervision.filters.prod') }}</span><span class="count" :class="{ active: envFilter === 'prod' }">{{ counts.prod }}</span>
          </button>
          <button type="button" class="filter-chip test" :class="{ active: envFilter === 'test' }" @click="setEnvFilter('test')">
            <span>{{ t('supervision.filters.test') }}</span><span class="count" :class="{ active: envFilter === 'test' }">{{ counts.test }}</span>
          </button>
          <button type="button" class="filter-chip dev" :class="{ active: envFilter === 'dev' }" @click="setEnvFilter('dev')">
            <span>{{ t('supervision.filters.dev') }}</span><span class="count" :class="{ active: envFilter === 'dev' }">{{ counts.dev }}</span>
          </button>
        </div>

        <div class="chip-group" role="group" :aria-label="t('supervision.filters.supervision')">
          <button type="button" class="filter-chip" :class="{ active: supervisionModeFilter === 'auto' }" @click="setModeFilter('auto')">
            <span>{{ t('supervision.filters.auto') }}</span><span class="count" :class="{ active: supervisionModeFilter === 'auto' }">{{ counts.auto }}</span>
          </button>
          <button type="button" class="filter-chip" :class="{ active: supervisionModeFilter === 'on_demand' }" @click="setModeFilter('on_demand')">
            <span>{{ t('supervision.filters.onDemand') }}</span><span class="count" :class="{ active: supervisionModeFilter === 'on_demand' }">{{ counts.onDemand }}</span>
          </button>
        </div>

        <div class="toolbar-right">
          <div class="view-toggle" role="group" aria-label="view mode">
            <button type="button" class="view-btn" :class="{ active: viewMode === 'cards' }" @click="viewMode = 'cards'"><i class="pi pi-th-large"></i><span>{{ t('supervision.views.cards') }}</span></button>
            <button type="button" class="view-btn" :class="{ active: viewMode === 'table' }" @click="viewMode = 'table'"><i class="pi pi-list"></i><span>{{ t('supervision.views.table') }}</span></button>
          </div>
          <button type="button" class="icon-btn" :aria-label="t('supervision.actions.refresh')" :disabled="refreshing" @click="refreshAll"><i class="pi pi-refresh" :class="{ 'pi-spin': refreshing }"></i></button>
        </div>
      </div>
      <div class="mvp-note" role="note"><i class="pi pi-info-circle"></i><span>{{ t('supervision.mvpNote') }}</span></div>
    </div>

    <div class="content-area">
      <div v-if="ui.isLoading.value" class="state-panel"><i class="pi pi-spin pi-spinner"></i><span>{{ t('supervision.loading') }}</span></div>

      <div v-else-if="ui.isError.value" class="state-panel state-error" role="alert">
        <i class="pi pi-exclamation-triangle"></i>
        <div>
          <p class="state-title">{{ t('common.error') }}</p>
          <p class="state-msg">{{ ui.errorMessage.value || t('common.error') }}</p>
        </div>
        <Button size="small" outlined :label="t('supervision.actions.retry')" @click="loadData()" />
      </div>

      <div v-else-if="filteredRows.length === 0" class="state-panel state-empty">
        <i class="pi pi-database"></i>
        <div>
          <p class="state-title">{{ t('supervision.empty.title') }}</p>
          <p class="state-msg">{{ t('supervision.empty.description') }}</p>
        </div>
        <Button size="small" icon="pi pi-plus" :label="t('supervision.actions.newConnection')" @click="openEnrollment" />
      </div>

      <template v-else>
        <div v-if="viewMode === 'cards'" class="cards-grid">
          <article v-for="row in filteredRows" :key="row.id" class="target-card" :class="`status-${normalizeStatus(row.supervision_status)}`">
            <div class="card-head">
              <div class="card-head-left">
                <div class="db-icon"><i class="pi pi-database"></i></div>
                <div class="card-title-block">
                  <div class="title-row">
                    <h3 class="card-name">{{ row.name }}</h3>
                    <span class="env-badge" :class="envChipClass(row.environment)">{{ envLabel(row.environment) }}</span>
                    <span class="supervision-badge">
                      <span class="dot" :class="supervisionDotClass(row.supervision_status)"></span>
                      {{ supervisionLabel(row.supervision_status) }}
                    </span>
                  </div>
                </div>
              </div>
              <button type="button" class="card-menu-btn" :title="t('supervision.actions.menu')" @click="runSavedTest(row.id)">
                <i class="pi" :class="testingSavedId === row.id ? 'pi-spin pi-spinner' : 'pi-ellipsis-v'"></i>
              </button>
            </div>

            <div class="card-meta">
              <div class="meta-item"><i class="pi pi-globe"></i><span class="meta-value" :title="`${row.host}:${row.port}`">{{ row.host }}:{{ row.port }}</span></div>
              <div class="meta-item"><i class="pi pi-server"></i><span class="meta-value" :title="row.service_name">{{ row.service_name }}</span></div>
              <div class="meta-item"><i class="pi pi-user"></i><span class="meta-value" :title="row.username">{{ row.username }}</span></div>
              <div class="meta-item"><i class="pi pi-desktop"></i><span class="meta-value muted">{{ row.host }}</span></div>
            </div>

            <div class="card-last-used">
              <i class="pi pi-clock"></i>
              <span>{{ formatRelative(row.last_checked_at || row.last_tested_at || row.last_collected_at) }}</span>
            </div>

            <div class="card-actions">
              <Button class="btn-live" icon="pi pi-chart-bar" :label="t('supervision.actions.openDashboard')" @click="openDashboard(row.id)" :loading="collectingId === row.id" />
            </div>
          </article>
        </div>

        <div v-else class="table-panel">
          <div class="table-panel-header">
            <div class="table-panel-title">
              <i class="pi pi-chart-bar"></i>
              <span>{{ t('supervision.table.title', { count: filteredRows.length }) }}</span>
            </div>
            <Button class="btn-export" icon="pi pi-download" :label="t('supervision.actions.export')" outlined size="small" disabled />
          </div>

          <DataTable
            :value="filteredRows"
            dataKey="id"
            responsiveLayout="scroll"
            class="targets-table"
            :rowHover="true"
          >
            <Column field="name" :header="t('supervision.fields.name')" sortable>
              <template #body="{ data }">
                <div class="name-cell">
                  <i class="pi pi-database name-db-icon"></i>
                  <span class="name-text" :title="data.name">{{ data.name }}</span>
                </div>
              </template>
            </Column>
            <Column :header="t('supervision.fields.envShort')" sortable sortField="environment" headerClass="col-center" bodyClass="col-center">
              <template #body="{ data }"><span class="env-badge" :class="envChipClass(data.environment)">{{ envLabel(data.environment) }}</span></template>
            </Column>
            <Column field="host" :header="t('supervision.fields.server')" sortable>
              <template #body="{ data }">
                <div class="server-cell">
                  <div class="server-host">{{ data.host }}</div>
                  <div class="server-sub" :title="data.host">{{ data.host }}</div>
                </div>
              </template>
            </Column>
            <Column field="service_name" :header="t('supervision.fields.service')" sortable>
              <template #body="{ data }"><span class="truncate-cell" :title="data.service_name">{{ data.service_name }}</span></template>
            </Column>
            <Column field="username" :header="t('supervision.fields.user')" sortable>
              <template #body="{ data }"><span class="truncate-cell" :title="data.username">{{ data.username }}</span></template>
            </Column>
            <Column :header="t('supervision.fields.status')" sortable sortField="supervision_status">
              <template #body="{ data }">
                <span class="supervision-badge table-badge">
                  <span class="dot" :class="supervisionDotClass(data.supervision_status)"></span>
                  {{ supervisionLabel(data.supervision_status) }}
                </span>
              </template>
            </Column>
            <Column :header="t('supervision.fields.collecte')">
              <template #body><span class="muted-dash">—</span></template>
            </Column>
            <Column :header="t('supervision.fields.score')" headerClass="col-center" bodyClass="col-center">
              <template #body><span class="muted-dash">—</span></template>
            </Column>
            <Column :header="t('supervision.fields.actions')" headerClass="col-right" bodyClass="col-right" style="min-width: 8rem">
              <template #body="{ data }">
                <div class="row-actions">
                  <button type="button" class="row-action-primary" :title="t('supervision.actions.openDashboard')" @click="openDashboard(data.id)" :disabled="collectingId === data.id">
                    <i class="pi" :class="collectingId === data.id ? 'pi-spin pi-spinner' : 'pi-chart-line'"></i>
                  </button>
                  <button type="button" class="card-menu-btn table-menu-btn" :title="t('supervision.actions.menu')" @click="runSavedTest(data.id)">
                    <i class="pi" :class="testingSavedId === data.id ? 'pi-spin pi-spinner' : 'pi-ellipsis-v'"></i>
                  </button>
                </div>
              </template>
            </Column>
          </DataTable>

          <div class="table-footer">
            <div class="table-page-size">
              <span>{{ t('supervision.table.rowsPerPage') }}</span>
              <select class="page-size-select" disabled><option>10</option></select>
            </div>
            <div class="table-count">{{ t('supervision.table.count', { count: filteredRows.length }) }}</div>
          </div>
        </div>
      </template>
    </div>

    <footer class="page-footer">
      <button type="button" class="footer-link"><i class="pi pi-question-circle"></i><span>{{ t('supervision.footer.legend') }}</span></button>
      <span class="footer-center"><i class="pi pi-clock"></i>{{ t('supervision.footer.updated') }}</span>
      <span class="footer-brand">{{ t('supervision.footer.brand') }}</span>
    </footer>

    <Dialog v-model:visible="enrollmentVisible" modal :closable="true" :dismissableMask="true" :showHeader="false" :blockScroll="true" class="enrollment-dialog" :style="{ width: 'min(680px, calc(100vw - 2rem))' }" :breakpoints="{ '960px': '95vw', '640px': 'calc(100vw - 1rem)' }">
      <div class="enrollment-modal">
        <div class="enrollment-header">
          <div class="enrollment-header-icon"><i class="pi pi-database"></i></div>
          <div class="enrollment-header-text">
            <h2>{{ t('supervision.enrollment.title') }}</h2>
            <p>{{ t('supervision.enrollment.subtitle') }}</p>
          </div>
          <button type="button" class="dialog-close" :aria-label="t('common.close')" @click="enrollmentVisible = false"><i class="pi pi-times"></i></button>
        </div>

        <div class="enrollment-body">
          <Message v-if="enrollmentError" severity="error" :closable="false">{{ enrollmentError }}</Message>
          <Message v-if="enrollmentTestResult" :severity="enrollmentTestResult.success ? 'success' : 'warn'" :closable="false">
            {{ enrollmentTestResult.message || (enrollmentTestResult.success ? t('supervision.enrollment.testSuccess') : t('supervision.enrollment.testFailed')) }}
          </Message>

          <label class="field">
            <span>{{ t('supervision.enrollment.nameLabel') }}</span>
            <InputText v-model="enrollmentForm.name" :placeholder="t('supervision.enrollment.namePlaceholder')" fluid />
          </label>

          <div class="form-grid form-grid-2">
            <label class="field">
              <span>{{ t('supervision.enrollment.hostLabel') }} <em>*</em></span>
              <InputText v-model="enrollmentForm.host" :placeholder="t('supervision.enrollment.hostPlaceholder')" fluid />
            </label>
            <label class="field">
              <span>{{ t('supervision.enrollment.portLabel') }} <em>*</em></span>
              <InputNumber v-model="enrollmentForm.port" :min="1" :max="65535" :useGrouping="false" placeholder="1521" fluid />
            </label>
          </div>

          <label class="field">
            <span>{{ t('supervision.enrollment.serviceLabel') }} <em>*</em></span>
            <InputText v-model="enrollmentForm.service_name" :placeholder="t('supervision.enrollment.servicePlaceholder')" fluid />
          </label>

          <label class="field">
            <span>{{ t('supervision.enrollment.userLabel') }} <em>*</em></span>
            <InputText v-model="enrollmentForm.username" :placeholder="t('supervision.enrollment.userPlaceholder')" fluid />
          </label>

          <div class="info-box info-box-orange">
            <Checkbox v-model="enrollmentForm.as_sysdba" :binary="true" inputId="as-sysdba" />
            <div>
              <label for="as-sysdba" class="info-box-title">{{ t('supervision.enrollment.sysdba') }}</label>
              <p class="info-box-desc">{{ t('supervision.enrollment.sysdbaHint') }}</p>
            </div>
          </div>

          <div class="info-box info-box-neutral collapsible-box">
            <button type="button" class="collapsible-trigger" @click="showAccountHelp = !showAccountHelp" :aria-expanded="showAccountHelp">
              <i class="pi pi-shield help-icon"></i>
              <span class="collapsible-text">
                <span class="info-box-title">{{ t('supervision.enrollment.accountTitle') }}</span>
                <span class="info-box-desc">{{ t('supervision.enrollment.accountHint') }}</span>
              </span>
              <i class="pi pi-chevron-down chevron" :class="{ open: showAccountHelp }"></i>
            </button>
            <div v-if="showAccountHelp" class="collapsible-content">
              {{ t('supervision.enrollment.accountDetails') }}
            </div>
          </div>

          <label class="field">
            <span>{{ t('supervision.enrollment.environmentLabel') }} <em>*</em></span>
            <Select v-model="enrollmentForm.environment" :options="[{label:t('supervision.env.dev'),value:'dev'},{label:t('supervision.env.test'),value:'test'},{label:t('supervision.env.prod'),value:'prod'}]" optionLabel="label" optionValue="value" :placeholder="t('supervision.enrollment.envPlaceholder')" fluid />
          </label>

          <label class="field">
            <span>{{ t('supervision.enrollment.passwordLabel') }} <em>*</em></span>
            <Password v-model="enrollmentForm.password" :feedback="false" toggleMask fluid inputClass="w-full" />
          </label>

          <div class="info-box info-box-neutral">
            <Checkbox v-model="enrollmentForm.keep_in_inventory" :binary="true" inputId="keep-inv" />
            <div>
              <label for="keep-inv" class="info-box-title">{{ t('supervision.enrollment.keepInInventory') }}</label>
              <p class="info-box-desc">{{ t('supervision.enrollment.keepInInventoryHint') }}</p>
            </div>
          </div>
        </div>

        <div class="enrollment-footer">
          <Button :label="t('supervision.actions.testConnection')" icon="pi pi-wrench" outlined severity="secondary" class="btn-test" :loading="testingEnrollment" @click="onTestEnrollment" />
          <div class="dialog-footer-right">
            <Button :label="t('supervision.actions.cancel')" text severity="secondary" @click="enrollmentVisible = false" />
            <Button :label="t('supervision.actions.connect')" iconPos="right" class="btn-connect" :loading="savingEnrollment" @click="onSaveEnrollment" />
          </div>
        </div>
      </div>
    </Dialog>
  </section>
</template>

<style scoped>
.supervision-page { display: flex; flex-direction: column; min-height: calc(100vh - 2rem); margin: -1rem -1.25rem -1.5rem; background: #f3f4f6; }
.page-header { position: sticky; top: 0; z-index: 20; background: #fff; border-bottom: 1px solid #fed7aa; box-shadow: 0 1px 2px rgba(17,24,39,.04); }
.page-header-main { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.7rem 1.5rem; }
.page-title-wrap { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
.page-title-icon { width: 36px; height: 36px; border-radius: 10px; background: #ffedd5; color: #ea580c; display: inline-flex; align-items: center; justify-content: center; font-size: 1rem; flex-shrink: 0; }
.page-title { margin: 0; font-size: 1.15rem; font-weight: 700; color: #111827; }
.header-actions { display: flex; align-items: center; gap: 0.5rem; }
.btn-new { background: linear-gradient(90deg, #ef4444, #f97316); border: none; font-weight: 600; }
.btn-new:hover { filter: brightness(0.98); }
.summary-bar { display: flex; align-items: center; gap: 1rem; padding: 0.45rem 1.5rem; background: rgba(255,247,237,.7); border-top: 1px solid rgba(254,215,170,.45); font-size: 0.8rem; flex-wrap: wrap; }
.summary-chip { display: inline-flex; align-items: center; gap: 0.4rem; border: 0; background: transparent; color: #374151; padding: 0.25rem 0.45rem; border-radius: 8px; cursor: pointer; font: inherit; }
.summary-chip i { color: #ea580c; font-size: 0.8rem; }
.summary-chip.active { background: #ffedd5; color: #9a3412; box-shadow: inset 0 0 0 1px #fdba74; }
.summary-chip.static { cursor: default; }
.summary-sep { color: #d1d5db; }

.toolbar-sticky { position: sticky; top: 89px; z-index: 15; background: rgba(249,250,251,.96); backdrop-filter: blur(4px); border-bottom: 1px solid #e5e7eb; }
.toolbar-row { display: flex; align-items: center; gap: 0.75rem; padding: 0.6rem 1.5rem; flex-wrap: wrap; }
.search-wrap { position: relative; flex: 1 1 220px; max-width: 420px; min-width: 180px; }
.search-icon { position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); color: #9ca3af; font-size: 0.85rem; }
.search-input { width: 100%; padding-left: 2.2rem; font-size: 0.88rem; }
.chip-group { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
.filter-chip { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.3rem 0.65rem; border-radius: 999px; border: 1px solid #e5e7eb; background: #fff; color: #4b5563; font-size: 0.75rem; font-weight: 500; cursor: pointer; transition: all .15s ease; }
.filter-chip:hover { border-color: #fdba74; background: #fff7ed; color: #c2410c; }
.filter-chip.active.all { background: linear-gradient(90deg,#ef4444,#f97316); color: #fff; border-color: #ea580c; }
.filter-chip.active.prod { background: #f1f5f9; color: #334155; border-color: #cbd5e1; }
.filter-chip.active.test { background: #f5f3ff; color: #6d28d9; border-color: #ddd6fe; }
.filter-chip.active.dev { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
.filter-chip.active:not(.all):not(.prod):not(.test):not(.dev) { background: #fff7ed; color: #c2410c; border-color: #fdba74; }
.count { min-width: 18px; height: 18px; padding: 0 0.35rem; border-radius: 999px; font-size: 0.68rem; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; background: #f3f4f6; color: #6b7280; }
.count.active { background: rgba(255,255,255,.9); color: #ea580c; }
.filter-chip.active.all .count.active { color: #ea580c; }
.toolbar-right { margin-left: auto; display: flex; align-items: center; gap: 0.5rem; }
.view-toggle { display: inline-flex; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 8px; padding: 2px; gap: 2px; }
.view-btn { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.3rem 0.6rem; border: 0; background: transparent; color: #6b7280; font-size: 0.78rem; font-weight: 500; border-radius: 6px; cursor: pointer; }
.view-btn.active { background: #fff; color: #ea580c; box-shadow: 0 1px 2px rgba(17,24,39,.06); }
.icon-btn { width: 34px; height: 34px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 8px; cursor: pointer; }
.icon-btn:hover { border-color: #fdba74; color: #ea580c; background: #fff7ed; }
.icon-btn:disabled { opacity: .6; cursor: wait; }
.mvp-note { display: flex; align-items: center; gap: 0.4rem; padding: 0.3rem 1.5rem 0.55rem; font-size: 0.72rem; color: #9a3412; }
.mvp-note i { color: #f97316; }

.content-area { flex: 1; padding: 1rem 1.5rem 1.25rem; }
.state-panel { background: #fff; border: 1px solid #e5e7eb; border-radius: 14px; padding: 1.25rem; display: flex; align-items: center; gap: 0.75rem; color: #4b5563; }
.state-error { color: #b91c1c; align-items: flex-start; }
.state-title { margin: 0; font-weight: 600; }
.state-msg { margin: 0.15rem 0 0; font-size: 0.9rem; }

.cards-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 1rem; align-items: stretch; }
.target-card {
  grid-column: span 12;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-left: 4px solid #f59e0b;
  border-radius: 14px;
  padding: 1rem;
  box-shadow: 0 1px 2px rgba(17,24,39,.04);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease;
  will-change: transform;
}
.target-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 24px rgba(17,24,39,.10);
  border-color: #fdba74;
}
.target-card:focus-within {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(17,24,39,.09);
  border-color: #fdba74;
}
@media (min-width: 900px) { .target-card { grid-column: span 6; } }
@media (min-width: 1400px) { .target-card { grid-column: span 4; } }
.target-card.status-auto { border-left-color: #22c55e; }
.target-card.status-disabled { border-left-color: #ef4444; }
.card-head { display: flex; justify-content: space-between; gap: 0.75rem; align-items: flex-start; }
.card-head-left { display: flex; gap: 0.65rem; min-width: 0; flex: 1; }
.db-icon { width: 34px; height: 34px; border-radius: 10px; background: #fff7ed; color: #ea580c; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.card-title-block { min-width: 0; flex: 1; }
.title-row { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
.card-name { margin: 0; font-size: 1.05rem; font-weight: 700; color: #111827; }
.env-badge { display: inline-flex; align-items: center; padding: 0.12rem 0.55rem; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
.env-test { background: #ede9fe; color: #6d28d9; }
.env-prod { background: #e2e8f0; color: #334155; }
.env-dev { background: #dbeafe; color: #1d4ed8; }
.env-default { background: #f3f4f6; color: #4b5563; }
.supervision-badge { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.15rem 0.55rem; border-radius: 999px; background: #f3f4f6; color: #4b5563; font-size: 0.72rem; font-weight: 500; }
.dot { width: 6px; height: 6px; border-radius: 999px; display: inline-block; }
.dot-auto { background: #22c55e; }
.dot-demand { background: #9ca3af; }
.dot-disabled { background: #ef4444; }
.card-menu-btn { width: 32px; height: 32px; border: 1px solid #e5e7eb; background: #fff; color: #6b7280; border-radius: 8px; cursor: pointer; }
.card-menu-btn:hover { background: #fff7ed; color: #ea580c; border-color: #fdba74; }
.card-meta { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem 1rem; padding: 0.7rem 0; border-top: 1px solid #f3f4f6; border-bottom: 1px solid #f3f4f6; }
.meta-item { display: flex; align-items: center; gap: 0.45rem; min-width: 0; font-size: 0.82rem; color: #374151; }
.meta-item i { color: #9ca3af; font-size: 0.8rem; width: 14px; }
.meta-value { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta-value.muted { color: #6b7280; }
.card-last-used { display: flex; align-items: center; gap: 0.4rem; font-size: 0.78rem; color: #6b7280; }
.card-last-used i { font-size: 0.78rem; color: #9ca3af; }
.card-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.btn-live { background: linear-gradient(90deg,#ef4444,#f97316); border: none; font-weight: 600; font-size: 0.85rem; }
.table-panel { background:#fff; border:1px solid #e5e7eb; border-radius:.5rem; box-shadow:0 1px 2px rgba(0,0,0,.04); overflow:hidden; }
.table-panel-header { display:flex; align-items:center; justify-content:space-between; gap:.75rem; padding:.65rem .9rem; background:#fff; border-bottom:1px solid #eef2f7; }
.table-panel-title { display:flex; align-items:center; gap:.5rem; font-size:.9rem; font-weight:600; color:#1f2937; }
.table-panel-title i { color:#ea580c; font-size:.95rem; }
.btn-export.p-button { color:#c2410c !important; border-color:#fed7aa !important; background:#fff7ed !important; font-size:.78rem !important; }
.targets-table :deep(.p-datatable-wrapper) { overflow:auto; }
.targets-table :deep(.p-datatable-thead > tr > th) { background:#f9fafb; color:#6b7280; font-size:.72rem; font-weight:700; text-transform:uppercase; letter-spacing:.04em; padding:.65rem .75rem; border-bottom:1px solid #e5e7eb; white-space:nowrap; }
.targets-table :deep(.p-datatable-thead > tr > th .p-column-header-content) { gap:.35rem; }
.targets-table :deep(.p-sortable-column .p-sortable-column-icon) { color:#9ca3af; width:.7rem; height:.7rem; }
.targets-table :deep(.p-datatable-tbody > tr > td) { font-size:.84rem; color:#374151; padding:.65rem .75rem; border-bottom:1px solid #f3f4f6; vertical-align:middle; }
.targets-table :deep(.p-datatable-tbody > tr:hover > td) { background:#f9fafb; }
.targets-table :deep(.p-datatable-tbody > tr:last-child > td) { border-bottom:0; }
.targets-table :deep(.col-center) { text-align:center; }
.targets-table :deep(.col-center .p-column-header-content) { justify-content:center; }
.targets-table :deep(.col-right) { text-align:right; }
.targets-table :deep(.col-right .p-column-header-content) { justify-content:flex-end; }
.name-cell { display:flex; align-items:center; gap:.5rem; min-width:0; }
.name-db-icon { color:#fb923c; font-size:.9rem; flex-shrink:0; }
.name-text { font-weight:600; color:#111827; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:220px; }
.server-cell { line-height:1.25; }
.server-host { color:#4b5563; font-size:.84rem; }
.server-sub { color:#9ca3af; font-size:.72rem; max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.truncate-cell { display:block; max-width:160px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#4b5563; }
.table-badge { font-size:.72rem; padding:.12rem .5rem; }
.muted-dash { color:#d1d5db; font-size:.85rem; }
.row-actions { display:flex; gap:.4rem; justify-content:flex-end; align-items:center; }
.row-action-primary { width:32px; height:32px; display:inline-flex; align-items:center; justify-content:center; border:0; border-radius:.375rem; background:linear-gradient(90deg,#ef4444,#f97316); color:#fff; cursor:pointer; box-shadow:0 1px 2px rgba(0,0,0,.08); transition:all .2s; }
.row-action-primary:hover:not(:disabled) { background:linear-gradient(90deg,#dc2626,#ea580c); box-shadow:0 4px 10px rgba(249,115,22,.28); }
.row-action-primary:disabled { opacity:.65; cursor:wait; }
.table-menu-btn { width:32px; height:32px; }
.table-footer { display:flex; align-items:center; justify-content:space-between; gap:.75rem; padding:.5rem .9rem; border-top:1px solid #eef2f7; background:#fff; font-size:.75rem; color:#6b7280; }
.table-page-size { display:flex; align-items:center; gap:.5rem; }
.page-size-select { border:1px solid #e5e7eb; border-radius:.375rem; padding:.2rem .4rem; font-size:.75rem; color:#374151; background:#fff; }
.table-count { color:#6b7280; }
.row-actions { display: flex; gap: 0.2rem; }

.page-footer { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.75rem 1.5rem; border-top: 1px solid #e5e7eb; background: rgba(249,250,251,.65); font-size: 0.78rem; color: #6b7280; margin-top: auto; }
.footer-link { display: inline-flex; align-items: center; gap: 0.4rem; border: 0; background: transparent; color: #6b7280; cursor: pointer; font: inherit; }
.footer-link:hover { color: #374151; }
.footer-center { display: inline-flex; align-items: center; gap: 0.4rem; }
.footer-brand { color: #9ca3af; }

.enrollment-form { display: grid; gap: 0.75rem; }
.dialog-subtitle { margin: 0; color: #6b7280; font-size: 0.9rem; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
.field { display: grid; gap: 0.3rem; font-size: 0.88rem; color: #374151; }
.help-text { margin: 0; font-size: 0.8rem; color: #6b7280; display: flex; align-items: center; gap: 0.4rem; }
.checks-row { display: flex; gap: 1rem; flex-wrap: wrap; }
.check { display: inline-flex; align-items: center; gap: 0.4rem; color: #374151; font-size: 0.88rem; }
.dialog-footer { width: 100%; display: flex; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
.dialog-footer-right { display: flex; gap: 0.5rem; }

@media (max-width: 1200px) { .card-meta { grid-template-columns: repeat(2, minmax(0,1fr)); } }
@media (max-width: 1024px) { .supervision-page { margin: -0.875rem -0.875rem -0.875rem; } .page-header-main, .summary-bar, .toolbar-row, .content-area, .page-footer, .mvp-note { padding-left: 1rem; padding-right: 1rem; } .toolbar-sticky { top: 81px; } }
@media (max-width: 768px) { .page-header-main { padding-top: 0.65rem; padding-bottom: 0.65rem; } .page-title { font-size: 1.05rem; } .toolbar-row { gap: 0.6rem; } .search-wrap { max-width: none; flex-basis: 100%; order: 1; } .chip-group { order: 2; } .toolbar-right { order: 3; margin-left: 0; width: 100%; justify-content: space-between; } .form-grid { grid-template-columns: 1fr; } .page-footer { flex-direction: column; align-items: flex-start; } }
@media (max-width: 640px) { .view-btn span { display: none; } .summary-sep { display: none; } .card-meta { grid-template-columns: 1fr 1fr; } }

/* Enrollment dialog (maquette 00_home_view2) - visual alignment */
:deep(.p-dialog-mask:has(.enrollment-dialog)) {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(1px);
}
:deep(.enrollment-dialog) {
  border-radius: 8px;
  box-shadow: 0 20px 45px rgba(17, 24, 39, 0.22);
  overflow: hidden;
}
:deep(.enrollment-dialog .p-dialog-content) {
  padding: 0;
  border-radius: 8px;
  overflow: hidden;
}
.enrollment-modal {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 2rem);
  background: #fff;
  overflow: hidden;
}
.enrollment-header {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e5e7eb;
  background: #fff;
}
.enrollment-header-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background: #ffedd5;
  color: #ea580c;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.15rem;
  flex-shrink: 0;
}
.enrollment-header-text { flex: 1; min-width: 0; padding-top: 0.05rem; }
.enrollment-header-text h2 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
  line-height: 1.25;
}
.enrollment-header-text p {
  margin: 0.15rem 0 0;
  font-size: 0.75rem;
  color: #6b7280;
  line-height: 1.2;
}
.dialog-close {
  width: 30px;
  height: 30px;
  margin: -0.15rem -0.35rem 0 0;
  border: 0;
  background: transparent;
  color: #9ca3af;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color .15s ease, color .15s ease;
}
.dialog-close:hover { background: #f3f4f6; color: #374151; }

.enrollment-body {
  padding: 1rem 1.5rem;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  flex: 1 1 auto;
  min-height: 0;
}
.form-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 1rem; }
.field { display: grid; gap: 0.25rem; font-size: 0.875rem; color: #111827; font-weight: 500; }
.field > span { line-height: 1.25; }
.field em { color: #ef4444; font-style: normal; margin-left: 1px; }
.field :deep(.p-inputtext),
.field :deep(.p-select),
.field :deep(.p-password),
.field :deep(.p-password-input) {
  width: 100%;
}
.field :deep(.p-inputtext),
.field :deep(.p-select),
.field :deep(.p-password-input) {
  min-height: 42px;
  border-radius: 6px;
  border-color: #d1d5db;
  font-size: 0.95rem;
  color: #111827;
  box-shadow: none;
}
.field :deep(.p-inputtext::placeholder),
.field :deep(.p-password-input::placeholder) { color: #9ca3af; }
.field :deep(.p-select-label) { padding-top: 0.55rem; padding-bottom: 0.55rem; font-size: 0.95rem; }
.field :deep(.p-inputtext:enabled:focus),
.field :deep(.p-select:not(.p-disabled).p-focus),
.field :deep(.p-password:not(.p-disabled).p-focus .p-password-input) {
  border-color: #f97316;
  box-shadow: 0 0 0 2px rgba(249, 115, 22, 0.25);
}
.field :deep(.p-select-dropdown) { color: #6b7280; width: 2.5rem; }
.field :deep(.p-password-toggle-mask-icon) { color: #9ca3af; }

.info-box {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem;
  border-radius: 8px;
  border: 1px solid;
}
.info-box-orange { background: #fff7ed; border-color: #fed7aa; }
.info-box-neutral { background: #f9fafb; border-color: #e5e7eb; }
.info-box-title { display: block; font-size: 0.875rem; font-weight: 500; color: #111827; cursor: pointer; line-height: 1.25; }
.info-box-desc { margin: 0.125rem 0 0; font-size: 0.75rem; color: #4b5563; line-height: 1.35; }
.info-box-orange .info-box-desc { color: #c2410c; font-weight: 500; margin-top: 0.2rem; }
.info-box :deep(.p-checkbox) { margin-top: 0.1rem; }
.info-box :deep(.p-checkbox-box) {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  border-color: #d1d5db;
}
.info-box :deep(.p-checkbox-checked .p-checkbox-box) {
  background: #ea580c;
  border-color: #ea580c;
}

.collapsible-box { padding: 0; display: block; }
.collapsible-trigger {
  width: 100%;
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color .15s ease;
}
.collapsible-trigger:hover { background: #f3f4f6; }
.collapsible-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.help-icon { color: #ea580c; margin-top: 0.05rem; font-size: 1.15rem; }
.chevron { color: #6b7280; font-size: 0.8rem; margin-top: 0.15rem; transition: transform .2s ease; }
.chevron.open { transform: rotate(180deg); }
.collapsible-content {
  padding: 0 0.75rem 0.75rem 2.65rem;
  font-size: 0.75rem;
  color: #4b5563;
  line-height: 1.45;
  animation: enroll-fade-in .18s ease-out;
}

.enrollment-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  border-top: 1px solid #e5e7eb;
  background: #f9fafb;
  flex-wrap: wrap;
}
.dialog-footer-right { display: flex; gap: 0.75rem; margin-left: auto; align-items: center; }
.btn-test:deep(.p-button) { background: #fff; }
:deep(.btn-test.p-button) {
  background: #fff;
  border-color: #d1d5db;
  color: #374151;
  font-weight: 500;
  border-radius: 6px;
}
:deep(.btn-test.p-button:hover) { background: #f3f4f6; border-color: #9ca3af; color: #111827; }
:deep(.btn-connect.p-button) {
  background: #ea580c;
  border-color: #ea580c;
  color: #fff;
  font-weight: 500;
  border-radius: 6px;
  min-width: 132px;
}
:deep(.btn-connect.p-button:hover) { background: #c2410c; border-color: #c2410c; }
:deep(.btn-connect.p-button:disabled) { opacity: .7; }
.enrollment-footer :deep(.p-button-text.p-button-secondary) { color: #4b5563; border-radius: 6px; }
.enrollment-footer :deep(.p-button-text.p-button-secondary:hover) { background: #f3f4f6; color: #111827; }

@keyframes enroll-fade-in {
  from { opacity: 0; transform: translateY(-2px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (max-width: 640px) {
  .form-grid-2 { grid-template-columns: 1fr; }
  .enrollment-header, .enrollment-body, .enrollment-footer { padding-left: 1rem; padding-right: 1rem; }
  .enrollment-footer { flex-direction: column; align-items: stretch; }
  .dialog-footer-right { margin-left: 0; justify-content: flex-end; }
}

/* Enrollment dialog (maquette 00_home_view2) - global overrides for PrimeVue mask/dialog */
body:has(.p-dialog-mask .enrollment-dialog) {
  overflow: hidden !important;
}
.p-dialog-mask:has(.enrollment-dialog) {
  background: rgba(0, 0, 0, 0.5) !important;
  backdrop-filter: blur(1px);
  overflow: hidden !important;
  padding: 1rem;
  box-sizing: border-box;
}
.enrollment-dialog.p-dialog {
  border-radius: 8px !important;
  box-shadow: 0 20px 45px rgba(17, 24, 39, 0.22) !important;
  overflow: hidden !important;
  border: 0 !important;
  max-height: calc(100vh - 2rem) !important;
  width: min(680px, calc(100vw - 2rem)) !important;
  display: flex !important;
  flex-direction: column !important;
}
.enrollment-dialog .p-dialog-content {
  padding: 0 !important;
  border-radius: 8px !important;
  overflow: hidden !important;
  background: #fff !important;
  display: flex !important;
  flex-direction: column !important;
  flex: 1 1 auto !important;
  min-height: 0 !important;
  max-height: calc(100vh - 2rem) !important;
  scrollbar-width: none;
}
.enrollment-dialog .p-dialog-content::-webkit-scrollbar { display: none; width: 0; height: 0; }
.enrollment-dialog .enrollment-modal {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  max-height: calc(100vh - 2rem);
  background: #fff;
  overflow: hidden !important;
}
.enrollment-dialog .enrollment-header {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e5e7eb;
  background: #fff;
  flex-shrink: 0;
}
.enrollment-dialog .enrollment-header-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background: #ffedd5;
  color: #ea580c;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.15rem;
  flex-shrink: 0;
}
.enrollment-dialog .enrollment-header-text { flex: 1; min-width: 0; padding-top: 0.05rem; }
.enrollment-dialog .enrollment-header-text h2 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
  line-height: 1.25;
}
.enrollment-dialog .enrollment-header-text p {
  margin: 0.15rem 0 0;
  font-size: 0.75rem;
  color: #6b7280;
  line-height: 1.2;
}
.enrollment-dialog .dialog-close {
  width: 30px;
  height: 30px;
  margin: -0.15rem -0.35rem 0 0;
  border: 0;
  background: transparent;
  color: #9ca3af;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color .15s ease, color .15s ease;
}
.enrollment-dialog .dialog-close:hover { background: #f3f4f6; color: #374151; }

.enrollment-dialog .enrollment-body {
  padding: 1rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  flex: 1 1 auto;
  min-height: 0;
  max-height: 100%;
  overflow-y: auto !important;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: #ea580c #ffedd5;
}
.enrollment-dialog .enrollment-body::-webkit-scrollbar { width: 10px; }
.enrollment-dialog .enrollment-body::-webkit-scrollbar-track { background: #ffedd5; border-radius: 8px; }
.enrollment-dialog .enrollment-body::-webkit-scrollbar-thumb { background: #ea580c; border-radius: 8px; border: 2px solid #ffedd5; }
.enrollment-dialog .enrollment-body::-webkit-scrollbar-thumb:hover { background: #c2410c; }
.enrollment-dialog .form-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 1rem; }
.enrollment-dialog .field { display: grid; gap: 0.25rem; font-size: 0.875rem; color: #111827; font-weight: 500; }
.enrollment-dialog .field > span { line-height: 1.25; }
.enrollment-dialog .field em { color: #ef4444; font-style: normal; margin-left: 1px; }
.enrollment-dialog .field .p-inputtext,
.enrollment-dialog .field .p-select,
.enrollment-dialog .field .p-password,
.enrollment-dialog .field .p-password-input { width: 100%; }
.enrollment-dialog .field .p-inputtext,
.enrollment-dialog .field .p-select,
.enrollment-dialog .field .p-password-input {
  min-height: 42px;
  border-radius: 6px;
  border: 1px solid #d1d5db;
  font-size: 0.95rem;
  color: #111827;
  box-shadow: none;
  background: #fff;
}
.enrollment-dialog .field .p-inputtext::placeholder,
.enrollment-dialog .field .p-password-input::placeholder { color: #9ca3af; }
.enrollment-dialog .field .p-select-label { padding: 0.55rem 0.75rem; font-size: 0.95rem; color: #111827; }
.enrollment-dialog .field .p-inputtext:enabled:focus,
.enrollment-dialog .field .p-select:not(.p-disabled).p-focus,
.enrollment-dialog .field .p-password:not(.p-disabled).p-focus .p-password-input {
  border-color: #f97316;
  box-shadow: 0 0 0 2px rgba(249, 115, 22, 0.25);
  outline: none;
}
.enrollment-dialog .field .p-select-dropdown { color: #6b7280; width: 2.5rem; }
.enrollment-dialog .field .p-password-toggle-mask-icon,
.enrollment-dialog .field .p-password-toggle-mask-button { color: #9ca3af; }

.enrollment-dialog .info-box {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem;
  border-radius: 8px;
  border: 1px solid;
}
.enrollment-dialog .info-box-orange { background: #fff7ed; border-color: #fed7aa; }
.enrollment-dialog .info-box-neutral { background: #f9fafb; border-color: #e5e7eb; }
.enrollment-dialog .info-box-title { display: block; font-size: 0.875rem; font-weight: 500; color: #111827; cursor: pointer; line-height: 1.25; }
.enrollment-dialog .info-box-desc { margin: 0.125rem 0 0; font-size: 0.75rem; color: #4b5563; line-height: 1.35; }
.enrollment-dialog .info-box-orange .info-box-desc { color: #c2410c; font-weight: 500; margin-top: 0.2rem; }
.enrollment-dialog .info-box .p-checkbox { margin-top: 0.1rem; }
.enrollment-dialog .info-box .p-checkbox-box {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  border: 1px solid #d1d5db;
  background: #fff;
}
.enrollment-dialog .info-box .p-checkbox-checked .p-checkbox-box {
  background: #ea580c;
  border-color: #ea580c;
}
.enrollment-dialog .info-box .p-checkbox-checked .p-checkbox-icon { color: #fff; }

.enrollment-dialog .collapsible-box { padding: 0; display: block; }
.enrollment-dialog .collapsible-trigger {
  width: 100%;
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color .15s ease;
}
.enrollment-dialog .collapsible-trigger:hover { background: #f3f4f6; }
.enrollment-dialog .collapsible-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.enrollment-dialog .help-icon { color: #ea580c; margin-top: 0.05rem; font-size: 1.15rem; }
.enrollment-dialog .chevron { color: #6b7280; font-size: 0.8rem; margin-top: 0.15rem; transition: transform .2s ease; }
.enrollment-dialog .chevron.open { transform: rotate(180deg); }
.enrollment-dialog .collapsible-content {
  padding: 0 0.75rem 0.75rem 2.65rem;
  font-size: 0.75rem;
  color: #4b5563;
  line-height: 1.45;
  animation: enroll-fade-in .18s ease-out;
}

.enrollment-dialog .enrollment-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  border-top: 1px solid #e5e7eb;
  background: #f9fafb;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.enrollment-dialog .dialog-footer-right { display: flex; gap: 0.75rem; margin-left: auto; align-items: center; }
.enrollment-dialog .btn-test.p-button {
  background: #fff;
  border: 1px solid #d1d5db;
  color: #374151;
  font-weight: 500;
  border-radius: 6px;
}
.enrollment-dialog .btn-test.p-button:hover { background: #f3f4f6; border-color: #9ca3af; color: #111827; }
.enrollment-dialog .btn-connect.p-button {
  background: #ea580c;
  border: 1px solid #ea580c;
  color: #fff;
  font-weight: 500;
  border-radius: 6px;
  min-width: 132px;
}
.enrollment-dialog .btn-connect.p-button:hover { background: #c2410c; border-color: #c2410c; }
.enrollment-dialog .btn-connect.p-button:disabled { opacity: .7; }
.enrollment-dialog .enrollment-footer .p-button-text.p-button-secondary { color: #4b5563; border-radius: 6px; }
.enrollment-dialog .enrollment-footer .p-button-text.p-button-secondary:hover { background: #f3f4f6; color: #111827; }

.enrollment-dialog.p-dialog-enter-active,
.enrollment-dialog.p-dialog-leave-active { transition: opacity .2s ease, transform .2s ease; }
.enrollment-dialog.p-dialog-enter-from,
.enrollment-dialog.p-dialog-leave-to { opacity: 0; transform: translateY(8px) scale(0.98); }

@keyframes enroll-fade-in {
  from { opacity: 0; transform: translateY(-2px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (max-width: 640px) {
  .enrollment-dialog .form-grid-2 { grid-template-columns: 1fr; }
  .enrollment-dialog .enrollment-header,
  .enrollment-dialog .enrollment-body,
  .enrollment-dialog .enrollment-footer { padding-left: 1rem; padding-right: 1rem; }
  .enrollment-dialog .enrollment-footer { flex-direction: column; align-items: stretch; }
  .enrollment-dialog .dialog-footer-right { margin-left: 0; justify-content: flex-end; }
}
</style>
