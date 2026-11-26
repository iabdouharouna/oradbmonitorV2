<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import { getTarget } from '@/services/api/endpoints/targets'
import { getLatestTargetState, collectTargetMonitoring } from '@/services/api/endpoints/monitoring'
import { useUiState } from '@/composables/useUiState'
import type { LatestTargetState, TargetSummary } from '@/types/api'
import { supervisionNavItems as navItems } from '@/composables/useSupervisionDetail'

type PerfTab = 'overview' | 'memory' | 'cpu' | 'io' | 'help'
type ScoreDomainRow = {
  name: string
  view: string
  weight: number
  score: number | null
  tone: string
  icon: string
  available: boolean
}
type VerdictReason = { view: string; kind: string; score: number | null }
type FormattedSize = { formatted?: string | null; value?: number | null; unit?: string }

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const ui = useUiState()
const targetId = String(route.params.targetId || '')
const target = ref<TargetSummary | null>(null)
const latest = ref<LatestTargetState | null>(null)
const refreshing = ref(false)
const activeTab = ref<PerfTab>('overview')
const scoreDialogVisible = ref(false)
const scoreHover = ref(false)
const perfScoreHover = ref(false)
const perfScoreDialogVisible = ref(false)
const perfScoreDialogTab = ref<'overview' | 'calculation' | 'actions'>('overview')
const scoreTab = ref<'overview' | 'calculation' | 'actions'>('overview')

const copySql = async (event: MouseEvent): Promise<void> => {
  const button = event.currentTarget as HTMLButtonElement
  const pre = button.parentElement?.nextElementSibling as HTMLElement | null
  const text = pre?.textContent?.trim() ?? ''
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    button.classList.add('copied')
    window.setTimeout(() => button.classList.remove('copied'), 1200)
  } catch {
    button.classList.add('copy-error')
    window.setTimeout(() => button.classList.remove('copy-error'), 1200)
  }
}

const onScoreHoverFocusOut = (event: FocusEvent): void => {
  const wrap = event.currentTarget as HTMLElement
  const next = event.relatedTarget as Node | null
  if (!next || !wrap.contains(next)) scoreHover.value = false
}
const onPerfScoreHoverFocusOut = (event: FocusEvent): void => {
  const wrap = event.currentTarget as HTMLElement
  const next = event.relatedTarget as Node | null
  if (!next || !wrap.contains(next)) perfScoreHover.value = false
}

const perfTabs: { id: PerfTab; label: string; icon: string }[] = [
  { id: 'overview', label: "Vue d'ensemble", icon: 'pi-th-large' },
  { id: 'memory', label: 'Mémoire', icon: 'pi-database' },
  { id: 'cpu', label: 'CPU', icon: 'pi-microchip' },
  { id: 'io', label: 'I/O & Cache', icon: 'pi-server' },
  { id: 'help', label: 'Aide', icon: 'pi-question-circle' }
]

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}
function asRows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(asRecord) : []
}
function asNumber(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}
function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}
function fmt(value: number | null, digits = 1): string {
  return value == null ? '—' : value.toFixed(digits)
}
function fmtInt(value: number | null): string {
  return value == null ? '—' : Math.round(value).toLocaleString('fr-FR')
}
function pct(value: number | null): string {
  return value == null ? '—' : `${value.toFixed(2)}%`
}
function barWidth(value: number | null): string {
  return `${Math.max(0, Math.min(100, Number(value ?? 0)))}%`
}
function sizeText(value: FormattedSize | null | undefined): string {
  if (!value) return '—'
  return value.formatted ?? (value.value == null ? '—' : `${value.value} ${value.unit ?? ''}`.trim())
}
function scoreFillClass(score: number | null): string {
  if (score == null) return ''
  if (score < 40) return 'bad'
  if (score < 80) return 'warn'
  return 'good'
}
function toneTintClass(tone: string): string {
  if (tone === 'bad' || tone === 'crit') return 'tint-red'
  if (tone === 'warn') return 'tint-yellow'
  if (tone === 'good' || tone === 'excellent') return 'tint-green'
  return 'tint-info'
}
function weightBadgeClass(weight: number): string {
  if (weight >= 15) return 'w-red'
  if (weight >= 10) return 'w-orange'
  return 'w-blue'
}
function scorePercent(score: number | null): string {
  return score == null ? '—' : `${score}%`
}

const perf = computed(() => latest.value?.performance ?? null)
const overview = computed(() => latest.value?.overview ?? null)
const globalHealth = computed(() => asRecord(overview.value?.global_health))
const executive = computed(() => asRecord(overview.value?.executive))
const domainCards = computed(() => asRows(overview.value?.domain_cards))
const scoreDomains = computed<ScoreDomainRow[]>(() => asRows(overview.value?.score_domains).map((d) => ({
  name: asString(d.name) ?? '—',
  view: asString(d.view) ?? '',
  weight: asNumber(d.weight) ?? 0,
  score: asNumber(d.score),
  tone: asString(d.tone) ?? '',
  icon: asString(d.icon) ?? 'pi-circle',
  available: d.available !== false
})))
const scoreInfoDomains = computed(() => asRows(overview.value?.score_info_domains).map((d) => ({
  name: asString(d.name) ?? '—',
  score: asNumber(d.score),
  note: asString(d.note) ?? 'Exposition informative',
  icon: asString(d.icon) ?? 'pi-verified'
})))

const statusLabels: Record<string, string> = {
  warning: 'Attention', critical: 'Critique', good: 'Bon', excellent: 'Excellent', unknown: 'Indéterminé'
}
const scoreValue = computed(() => {
  const value = asNumber(globalHealth.value.global_score) ?? asNumber(latest.value?.score)
  return value == null ? '—' : String(Math.round(value))
})
const scoreStatus = computed(() => asString(executive.value.posture) ?? statusLabels[String(globalHealth.value.status ?? '')] ?? 'Indéterminé')
const scoreBarWidth = computed(() => `${Number(asNumber(globalHealth.value.global_score) ?? 0)}%`)
const scoreSummary = computed(() => {
  const domains = scoreDomains.value
  const critical = domains.filter((d) => d.tone === 'bad' || d.tone === 'crit')
  const warn = domains.filter((d) => d.tone === 'warn')
  const good = domains.filter((d) => d.tone === 'good' || d.tone === 'excellent')
  const excellent = good.filter((d) => (d.score ?? 0) >= 80)
  return {
    criticalCount: critical.length,
    warnCount: warn.length,
    goodOnlyCount: good.length - excellent.length,
    excellentCount: excellent.length,
    criticalNames: critical.map((d) => d.name).filter(Boolean).join(', ')
  }
})
const scoreChip = computed(() => scoreSummary.value.criticalCount
  ? `${scoreSummary.value.criticalCount} domaine(s) critique(s)`
  : 'Aucun domaine critique')
const verdictReasons = computed<VerdictReason[]>(() => asRows(globalHealth.value.verdict_bound_reasons).map((r) => ({
  view: asString(r.view) ?? '',
  kind: asString(r.kind) ?? '',
  score: asNumber(r.score)
})))
function reasonName(reason: VerdictReason): string {
  const card = domainCards.value.find((c) => asString(c.view) === reason.view)
  if (card) return asString(card.name) ?? reason.view
  const domain = scoreDomains.value.find((d) => d.view === reason.view || d.name.toLowerCase() === reason.view.toLowerCase())
  return domain?.name ?? reason.view
}
const verdictDomains = computed(() => verdictReasons.value.map(reasonName).filter(Boolean).join(', ') || '—')
const verdictLabel = computed(() => globalHealth.value.verdict_bounded ? `Verdict borné à ${scoreStatus.value}` : 'Verdict non borné')
const exampleRows = computed(() => scoreDomains.value.slice(0, 3).map((d) => ({
  name: d.name,
  score: d.score,
  weight: d.weight,
  contribution: (d.score ?? 0) * d.weight
})))
const exampleTotal = computed(() => exampleRows.value.reduce((sum, row) => sum + row.contribution, 0))
const exampleWeights = computed(() => exampleRows.value.reduce((sum, row) => sum + row.weight, 0))

const scoreScale = [
  { range: '80-100%', label: 'Excellent', desc: 'Système en excellent état', tone: 'excellent', icon: 'pi-check-circle' },
  { range: '60-79%', label: 'Bon', desc: 'Système fonctionnel, optimisations possibles', tone: 'good', icon: 'pi-info-circle' },
  { range: '40-59%', label: 'Attention', desc: 'Attention requise, problèmes à surveiller', tone: 'warn', icon: 'pi-exclamation-triangle' },
  { range: '0-39%', label: 'Critique', desc: 'Action urgente nécessaire', tone: 'crit', icon: 'pi-times-circle' }
]

const perfScoreScale = [
  { range: '80-100%', label: 'Excellent', desc: 'Performance optimale', tone: 'excellent', icon: 'pi-check-circle' },
  { range: '60-79%', label: 'Bon', desc: 'Bonne performance, optimisations possibles', tone: 'good', icon: 'pi-arrow-up' },
  { range: '40-59%', label: 'Attention', desc: 'Performance dégradée, actions recommandées', tone: 'warn', icon: 'pi-exclamation-triangle' },
  { range: '0-39%', label: 'Critique', desc: 'Performance critique, intervention urgente', tone: 'crit', icon: 'pi-exclamation-circle' }
]

const perfScoreDialogBadge = computed(() => {
  if (perfScoreDialogTab.value === 'calculation') return 'Score calculé il y a 5 min — le reste de la vue reflète la dernière actualisation'
  if (perfScoreDialogTab.value === 'actions') return 'Score calculé il y a 7 min — le reste de la vue reflète la dernière actualisation'
  return "Calculé à l'instant"
})

const sga = computed(() => perf.value?.memory.sga ?? null)
const pga = computed(() => perf.value?.memory.pga ?? null)
const sessions = computed(() => perf.value?.sessions.current ?? null)
const cpuUsage = computed(() => perf.value?.cpu.usage ?? null)
const advanced = computed(() => perf.value?.cpu.advanced_metrics ?? null)
const waitClasses = computed(() => perf.value?.cpu.wait_classes ?? null)
const ioStats = computed(() => perf.value?.io.stats ?? null)
const cache = computed(() => perf.value?.cache ?? null)
const bufferCache = computed(() => perf.value?.cache.buffer_cache ?? null)
const libraryCache = computed(() => perf.value?.cache.library_cache ?? null)
const perfMetrics = computed(() => perf.value?.performance_metrics ?? null)
const recommendations = computed(() => perf.value?.recommendations ?? [])
const topConsumers = computed(() => perf.value?.sessions.top_consumers ?? [])
const topSql = computed(() => perf.value?.cpu.top_sql ?? [])
const topSessions = computed(() => perf.value?.cpu.top_sessions.sessions ?? [])
const perfScore = computed(() => perf.value?.health_indicators.performance_score ?? null)
const dataQuality = computed(() => perf.value?.health_indicators.data_quality ?? '—')
const coverageState = computed(() => perf.value?.coverage.coverage_state ?? '—')
const perfScoreStatusLabel = computed(() => {
  const s = perfScore.value
  if (s == null) return 'Indisponible'
  if (s >= 80) return 'Excellent'
  if (s >= 60) return 'Bon'
  if (s >= 40) return 'Attention'
  return 'Critique'
})
const perfScoreStatusTone = computed(() => {
  const s = perfScore.value
  if (s == null) return 'neutral'
  if (s >= 80) return 'good'
  if (s >= 60) return 'good'
  if (s >= 40) return 'warn'
  return 'crit'
})
const perfBreakdownHoverRows = computed(() => {
  const breakdown = perf.value?.health_indicators.performance_breakdown
  const rows = [
    { key: 'reactivity', name: 'Réactivité DB', icon: 'pi-chart-line' },
    { key: 'memory', name: 'Efficacité Mémoire', icon: 'pi-database' },
    { key: 'io', name: 'Efficacité I/O', icon: 'pi-server' },
    { key: 'sql', name: 'Efficacité SQL', icon: 'pi-bolt' },
    { key: 'contention', name: 'Contention', icon: 'pi-users' }
  ] as const
  return rows.map((row) => {
    const cat = breakdown?.[row.key]
    const score = cat?.score == null ? null : Number(cat.score)
    const max = cat?.max_score == null ? null : Number(cat.max_score)
    const valueLabel = score != null && max != null ? `${Math.round(score)}/${Math.round(max)}` : '—'
    const ratio = score != null && max != null && max > 0 ? score / max : null
    const tone = ratio == null ? 'neutral' : ratio >= 0.8 ? 'good' : ratio >= 0.5 ? 'warn' : 'crit'
    return { name: row.name, icon: row.icon, valueLabel, tone }
  })
})
const ioRatio = computed(() => {
  const reads = ioStats.value?.physical_reads ?? null
  const writes = ioStats.value?.physical_writes ?? null
  if (reads == null || writes == null) return { read: null, write: null }
  const total = reads + writes
  if (total <= 0) return { read: null, write: null }
  return { read: (reads / total) * 100, write: (writes / total) * 100 }
})
const bufferAvoided = computed(() => {
  const logical = bufferCache.value?.logical_reads ?? null
  const physical = bufferCache.value?.physical_reads ?? null
  return logical == null || physical == null ? null : logical - physical
})
const libraryReloadPct = computed(() => {
  const reloads = libraryCache.value?.reloads ?? null
  const pins = libraryCache.value?.pins ?? null
  return reloads == null || pins == null || pins <= 0 ? null : (reloads / pins) * 100
})

type HealthTone = 'slate' | 'green' | 'green-bright' | 'yellow' | 'orange' | 'red'
type HealthRow = { key: string; label: string; icon: string; value: number; tone: HealthTone; desc: string }
type MetricTone = 'slate' | 'blue' | 'green' | 'yellow' | 'orange' | 'red' | 'exec'
type BadgeTone = 'slate' | 'blue' | 'green' | 'yellow' | 'orange' | 'red'
type MetricRowView = {
  key: string
  label: string
  icon: string
  desc: string
  suffix: string
  valueText: string
  unit: string
  tone: MetricTone
  badgeText: string
  badgeTone: BadgeTone
}

/** Deynao `co` formatter: null → « — » (notre convention; Deynao affiche 0). */
function fmtCo(value: number | null | undefined): string {
  if (value == null) return '—'
  if (value === 0) return '0'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1e9) return sign + trimDecimals(abs / 1e9, 1) + 'B'
  if (abs >= 1e6) return sign + trimDecimals(abs / 1e6, 1) + 'M'
  if (abs >= 1e3) return sign + trimDecimals(abs / 1e3, 1) + 'K'
  if (abs >= 10) return sign + String(Math.round(abs))
  if (abs >= 1) {
    const d = Math.round(abs * 10) / 10
    return sign + (Number.isInteger(d) ? String(d) : d.toFixed(1))
  }
  return sign + String(parseFloat((Math.round(abs * 100) / 100).toFixed(2)))
}
function trimDecimals(value: number, digits: number): string {
  return parseFloat(value.toFixed(digits)).toString()
}

const loadState = computed(() => {
  const usage = perf.value?.cpu.usage
  const adv = advanced.value
  const pm = perfMetrics.value
  const dbTime = adv?.db_time_per_sec || pm?.db_time_per_sec || 0
  const maxAas = Math.max(pm?.avg_active_sessions || 0, adv?.aas || 0)
  const dbCpu = usage?.db_cpu_ratio || 0
  const dbWait = usage?.db_wait_ratio || 0
  const breakdown = asRows(waitClasses.value?.breakdown)
  const networkPct = asNumber(breakdown.find((row) => asString(row.class) === 'Network')?.pct) ?? 0
  const hasWaitData = waitClasses.value?.data_available === true && breakdown.length > 0
  const networkClass = hasWaitData && networkPct >= 50
  const degradedWait = !hasWaitData && dbCpu <= 5 && dbWait >= 95
  const networkWaiting = (networkClass || degradedWait) && (maxAas < 10 || dbTime < 20)
  const loadProfile = dbWait >= 80 ? 'wait_bound' : dbCpu >= 60 ? 'cpu_bound' : 'mixed'
  const isDbIdle = dbTime < 0.1 && maxAas < 0.1
  return {
    isDbIdle,
    isNetworkWaiting: isDbIdle ? false : networkWaiting,
    loadProfile: loadProfile as 'wait_bound' | 'cpu_bound' | 'mixed'
  }
})

const HEALTH_BASE_DESC: Record<'cache' | 'io' | 'memory', string> = {
  cache: 'Buffer Cache Hit Ratio. Lectures depuis la mémoire vs disque. Cible: ≥90%.',
  io: 'Efficacité I/O (cache hit ratio disque). Lectures évitées grâce au cache.',
  memory: "Santé mémoire : utilisation de la SGA croisée avec l'activité réelle de la base et les éventuels symptômes Oracle (erreurs ORA-04031/04036)."
}
const HEALTH_DESC_NON_PROD: Record<'cache' | 'io' | 'memory', string> = {
  cache: 'Base de développement, test ou recette — ratio cache affiché à titre informatif, sans coloration de criticité.',
  io: 'Base de développement, test ou recette — efficacité I/O affichée à titre informatif, sans coloration de criticité.',
  memory: 'Base de développement, test ou recette — indicateur affiché à titre informatif, sans coloration de criticité.'
}
const HEALTH_DESC_PROD_IDLE: Record<'cache' | 'io' | 'memory', string> = {
  cache: "Activité de la base actuellement faible — ratio cache affiché à titre informatif, à réévaluer en période d'activité soutenue.",
  io: "Activité de la base actuellement faible — efficacité I/O affichée à titre informatif, à réévaluer en période d'activité soutenue.",
  memory: "Activité de la base actuellement faible — indicateur affiché à titre informatif, à réévaluer en période d'activité normale."
}
function healthDesc(tone: HealthTone, isProd: boolean, kind: 'cache' | 'io' | 'memory'): string {
  if (tone !== 'slate') return HEALTH_BASE_DESC[kind]
  return isProd ? HEALTH_DESC_PROD_IDLE[kind] : HEALTH_DESC_NON_PROD[kind]
}
function thresholdTone(value: number, th: { green: number; yellow: number; orange: number }): HealthTone {
  if (value >= th.green) return 'green'
  if (value >= th.yellow) return 'yellow'
  if (value >= th.orange) return 'orange'
  return 'red'
}
function cacheIoTone(
  hit: number,
  ctx: { isProd: boolean; isWorkload: boolean; aas: number; sgaUsed: number | null; ora4031: number }
): HealthTone {
  if (!ctx.isProd || !ctx.isWorkload) return 'slate'
  if (hit < 80 && ctx.sgaUsed != null && ctx.sgaUsed > 95 && ctx.ora4031 > 0) return 'red'
  if ((hit < 85 && ctx.sgaUsed != null && ctx.sgaUsed > 90 && ctx.aas > 2) || (hit < 80 && ctx.aas > 2)) return 'orange'
  if (hit < 80) return 'yellow'
  if (hit >= 95) return 'green'
  if (hit >= 90) return 'green-bright'
  return 'yellow'
}
function memoryTone(
  used: number,
  ctx: { isProd: boolean; isWorkload: boolean; aas: number; cacheHit: number | null; ora4031: number; ora4036: number }
): HealthTone {
  if (!ctx.isProd || !ctx.isWorkload) return 'slate'
  if (used > 95 && ctx.cacheHit != null && ctx.cacheHit < 80 && ctx.ora4031 > 0) return 'red'
  if ((used > 90 && ctx.cacheHit != null && ctx.cacheHit < 85 && ctx.aas > 2) || ctx.ora4031 > 0) return 'orange'
  if (ctx.ora4036 > 0 || used > 92) return 'yellow'
  if (used >= 60) return 'green'
  if (used >= 40) return 'yellow'
  return 'yellow'
}

const healthRows = computed<HealthRow[]>(() => {
  const data = perf.value
  if (!data) return []
  const env = String(target.value?.environment ?? '').toLowerCase()
  const isProd = env === 'production' || env === 'prod'
  const isWorkload = !loadState.value.isDbIdle
  const memoryCat = asRecord(data.health_indicators.performance_breakdown.memory)
  const ctx = {
    isProd,
    isWorkload,
    aas: Math.max(perfMetrics.value?.avg_active_sessions ?? 0, advanced.value?.aas ?? 0),
    sgaUsed: asNumber(sga.value?.used_pct),
    cacheHit: asNumber(bufferCache.value?.hit_ratio),
    ora4031: asNumber(memoryCat.recent_ora_04031_count) ?? 0,
    ora4036: asNumber(memoryCat.recent_ora_04036_count) ?? 0
  }
  const round2 = (value: number): number => Math.round(value * 100) / 100
  const rows: HealthRow[] = []

  const hostCpu = asNumber(data.cpu.usage.host_cpu_pct)
  if (hostCpu != null && hostCpu > 0) {
    const value = round2(Math.max(0, 100 - hostCpu))
    rows.push({
      key: 'cpu',
      label: 'CPU',
      icon: 'pi-microchip',
      value,
      tone: thresholdTone(value, { green: 80, yellow: 60, orange: 40 }),
      desc: 'Capacité CPU disponible. 100% = aucune charge, 0% = saturé.'
    })
  }
  if (ctx.cacheHit != null) {
    const value = round2(ctx.cacheHit)
    const tone = cacheIoTone(value, ctx)
    rows.push({ key: 'cache', label: 'Cache', icon: 'pi-database', value, tone, desc: healthDesc(tone, isProd, 'cache') })
  }
  const current = data.sessions.current
  if (current && (current.data_available === true || (current.max_sessions ?? 0) > 0)) {
    const value = round2(Math.max(0, 100 - (current.usage_pct ?? 0)))
    rows.push({
      key: 'sessions',
      label: 'Capacité Sessions',
      icon: 'pi-users',
      value,
      tone: thresholdTone(value, { green: 80, yellow: 60, orange: 40 }),
      desc: 'Capacité sessions disponible. 100% = toutes libres, 0% = limite atteinte.'
    })
  }
  const ioHit = asNumber(data.io.stats.cache_hit_ratio)
  if (ioHit != null) {
    const value = round2(ioHit)
    const tone = cacheIoTone(value, ctx)
    rows.push({ key: 'io', label: 'I/O', icon: 'pi-server', value, tone, desc: healthDesc(tone, isProd, 'io') })
  }
  if (ctx.sgaUsed != null && ctx.sgaUsed > 0 && asNumber(memoryCat.score) != null) {
    const value = round2(ctx.sgaUsed)
    const tone = memoryTone(value, ctx)
    rows.push({ key: 'memory', label: 'Mémoire', icon: 'pi-credit-card', value, tone, desc: healthDesc(tone, isProd, 'memory') })
  }
  return rows
})

const metricRows = computed<MetricRowView[]>(() => {
  const { isDbIdle, isNetworkWaiting, loadProfile } = loadState.value
  const dbTimeRaw = perfMetrics.value?.db_time_per_sec ?? advanced.value?.db_time_per_sec ?? null
  const dbTimeVal = dbTimeRaw ?? 0
  const aasRaw = perfMetrics.value?.avg_active_sessions ?? null
  const aasVal = aasRaw ?? 0
  const execRaw = perfMetrics.value?.executions_per_sec ?? null
  const cpuCount = asNumber(asRecord(perf.value?.health_indicators.performance_breakdown.reactivity).cpu_count)
    ?? advanced.value?.cpu_count
    ?? 4

  let dbTone: MetricTone = 'red'
  if (isDbIdle || dbTimeVal === 0) dbTone = 'slate'
  else if (isNetworkWaiting) dbTone = 'blue'
  else if (dbTimeVal < 1) dbTone = 'green'
  else if (dbTimeVal < 5) dbTone = 'yellow'
  else if (dbTimeVal < 10) dbTone = 'orange'
  let dbBadgeTone: BadgeTone = 'red'
  let dbBadgeText = 'Critique'
  if (isDbIdle) { dbBadgeTone = 'slate'; dbBadgeText = 'Inactif' }
  else if (isNetworkWaiting) { dbBadgeTone = 'blue'; dbBadgeText = 'Attente réseau' }
  else if (dbTimeVal < 1) { dbBadgeTone = 'green'; dbBadgeText = 'Faible' }
  else if (dbTimeVal < 5) { dbBadgeTone = 'yellow'; dbBadgeText = 'Normal' }
  else if (dbTimeVal < 10) { dbBadgeTone = 'orange'; dbBadgeText = 'Élevé' }

  const aasRatio = cpuCount > 0 ? aasVal / cpuCount : aasVal
  let aasTone: MetricTone = 'red'
  if (isDbIdle) aasTone = 'slate'
  else if (aasRatio < 1) aasTone = 'green'
  else if (aasRatio < 2) aasTone = 'yellow'
  else if (aasRatio < 5 || loadProfile === 'wait_bound') aasTone = 'orange'
  let aasBadgeTone: BadgeTone = 'red'
  let aasBadgeText = 'Critique'
  if (isDbIdle) { aasBadgeTone = 'slate'; aasBadgeText = 'Inactif' }
  else if (isNetworkWaiting) { aasBadgeTone = 'blue'; aasBadgeText = 'Attente réseau' }
  else if (aasRatio < 1) { aasBadgeTone = 'green'; aasBadgeText = 'Optimal' }
  else if (aasRatio < 2) { aasBadgeTone = 'yellow'; aasBadgeText = 'Bon' }
  else if (aasRatio < 5) { aasBadgeTone = 'orange'; aasBadgeText = 'Attention' }
  else if (loadProfile === 'wait_bound') { aasBadgeTone = 'orange'; aasBadgeText = "Charge d'attente" }

  return [
    {
      key: 'dbtime',
      label: 'DB Time',
      icon: 'pi-clock',
      desc: 'Temps total passé en base de données',
      suffix: '',
      valueText: fmtCo(dbTimeRaw),
      unit: 'sec/sec',
      tone: dbTone,
      badgeText: dbBadgeText,
      badgeTone: dbBadgeTone
    },
    {
      key: 'aas',
      label: 'Charge Oracle (AAS)',
      icon: 'pi-wave-pulse',
      desc: 'Secondes de travail DB par seconde',
      suffix: !isDbIdle && aasRaw != null && cpuCount > 0 ? ` (${fmtCo(aasRaw / cpuCount)}x ${cpuCount} CPUs)` : '',
      valueText: fmtCo(aasRaw),
      unit: 'sec/sec',
      tone: aasTone,
      badgeText: aasBadgeText,
      badgeTone: aasBadgeTone
    },
    {
      key: 'exec',
      label: 'Exécutions SQL',
      icon: 'pi-bolt',
      desc: 'Requêtes exécutées par seconde',
      suffix: '',
      valueText: fmtCo(execRaw),
      unit: '/sec',
      tone: 'exec',
      badgeText: 'Info',
      badgeTone: 'blue'
    }
  ]
})

const consumersLimited = computed(() => (sessions.value?.total ?? 0) > topConsumers.value.length)

const SEVERITY_WEIGHT: Record<string, number> = { critical: 4, high: 3, medium: 2, info: 1 }
const SEVERITY_ALIASES: Record<string, string> = { immediate: 'critical', planned: 'high', monitoring: 'medium', warning: 'medium', low: 'info' }
function severityKey(rec: { priority?: string | null; severity?: string | null }): string {
  const raw = String(rec.priority ?? rec.severity ?? '').toLowerCase().trim()
  const mapped = SEVERITY_ALIASES[raw] ?? raw
  return mapped in SEVERITY_WEIGHT ? mapped : 'info'
}
const sortedRecommendations = computed(() =>
  [...recommendations.value].sort((a, b) => (SEVERITY_WEIGHT[severityKey(b)] ?? 0) - (SEVERITY_WEIGHT[severityKey(a)] ?? 0))
)

// Accordion for the guided SQL script panel (verification + application steps).
const openScriptTitle = ref<string | null>(null)
function toggleScript(title: string | null): void {
  openScriptTitle.value = openScriptTitle.value === title ? null : title
}
async function copyRecoScript(script: string | null): Promise<void> {
  if (!script) return
  try {
    await navigator.clipboard.writeText(script)
  } catch {
    /* clipboard unavailable — panel still shows the script */
  }
}

const sgaComponents = computed(() => asRows(perf.value?.memory.components).map((c, index) => ({
  name: asString(c.name) ?? `Composant ${index + 1}`,
  size: asString(c.size) ?? asString(c.current_size_formatted) ?? '—',
  resizable: c.resizable === true
})))

const waitColors = ['#3b82f6', '#94a3b8', '#a855f7', '#f59e0b', '#ef4444', '#10b981', '#0ea5e9', '#f472b6']
const waitRows = computed(() => asRows(waitClasses.value?.breakdown).map((row, index) => ({
  label: asString(row.class) ?? 'Autre',
  pct: asNumber(row.pct),
  color: waitColors[index % waitColors.length]
})))

const topSegments = computed(() => asRows(perf.value?.io.top_segments).map((segment, index) => ({
  name: asString(segment.segment_name) ?? asString(segment.name) ?? `Segment ${index + 1}`,
  meta: asString(segment.segment_type) ?? asString(segment.owner) ?? '—',
  total: asNumber(segment.total_io) ?? asNumber(segment.io) ?? null,
  reads: asNumber(segment.reads) ?? null,
  writes: asNumber(segment.writes) ?? null
})))

const uptimeLabel = computed(() => {
  const seconds = advanced.value?.uptime_seconds
  if (seconds == null) return '—'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return hours > 0 ? `${hours}h ${minutes}min` : `${minutes}min`
})
const dbVersion = computed(() => asString(asRecord(overview.value?.instance).version) ?? '—')

const lastCheck = computed(() => latest.value?.last_checked_at ?? target.value?.last_tested_at ?? null)
function fmtRelative(v?: string | null) {
  if (!v) return 'il y a quelques instants'
  const d = new Date(v); if (Number.isNaN(d.getTime())) return v
  const sec = Math.max(1, Math.floor((Date.now() - d.getTime()) / 1000))
  if (sec < 60) return `il y a ${sec}s`
  const min = Math.floor(sec / 60); if (min < 60) return `il y a ${min} min`
  const h = Math.floor(min / 60); if (h < 24) return `il y a ${h}h`
  return d.toLocaleString()
}
const envLabel = computed(() => {
  const e = String(target.value?.environment || 'test').toLowerCase()
  return e === 'prod' || e === 'production' ? 'PROD' : e === 'dev' || e === 'development' ? 'DEV' : 'Test'
})

const perfScoreTone = computed(() => {
  const s = perfScore.value
  if (s == null) return 'tone-info'
  if (s >= 80) return 'tone-good'
  if (s >= 60) return 'tone-warn'
  if (s >= 40) return 'tone-orange'
  return 'tone-crit'
})

function kpiTone(available: boolean | undefined, value: number | null | undefined, warnAt = 80, critAt = 90): string {
  if (!available || value == null) return 'tone-info'
  if (value >= critAt) return 'tone-crit'
  if (value >= warnAt) return 'tone-warn'
  return 'tone-good'
}

const sgaKpiTone = computed(() => {
  if (!sga.value?.data_available) return 'tone-info'
  return envLabel.value === 'Test' ? 'tone-slate' : kpiTone(true, sga.value.used_pct, 85, 95)
})
const sgaStatusLabel = computed(() => !sga.value?.data_available ? 'Indisponible' : (envLabel.value === 'Test' ? 'Non-production' : sga.value.used_pct != null && sga.value.used_pct >= 95 ? 'Critique' : sga.value.used_pct != null && sga.value.used_pct >= 85 ? 'Attention' : 'Normal'))

const pgaKpiTone = computed(() => kpiTone(pga.value?.data_available, pga.value?.used_pct, 80, 95))
const pgaStatusLabel = computed(() => !pga.value?.data_available ? 'Indisponible' : (pga.value.used_pct != null && pga.value.used_pct >= 95 ? 'Critique' : pga.value.used_pct != null && pga.value.used_pct >= 80 ? 'Attention' : 'Normal'))
const pgaMarginText = computed(() => {
  const target = pga.value?.target_mb
  const allocated = pga.value?.allocated_mb
  if (target == null || allocated == null) return sizeText(pga.value?.freeable_formatted)
  const marginMb = Math.round((target - allocated) * 100) / 100
  if (marginMb >= 1024) return `${(marginMb / 1024).toFixed(1)} GB`
  return `${marginMb.toFixed(marginMb % 1 === 0 ? 0 : 1)} MB`
})

const cpuHasHost = computed(() => cpuUsage.value?.host_cpu_pct != null)
const cpuKpiLabel = computed(() => 'CPU Système')
const cpuKpiMainValue = computed(() => cpuUsage.value?.host_cpu_pct ?? null)
const cpuKpiSubLabel = computed(() => 'DB CPU')
const cpuKpiSubValue = computed(() => cpuUsage.value?.db_cpu_ratio ?? null)
const cpuKpiNote = computed(() => (!cpuHasHost.value && cpuUsage.value?.data_available) ? 'CPU serveur non mesuré par la base (V$SYSMETRIC)' : '')
const cpuKpiTone = computed(() => {
  if (!cpuUsage.value?.data_available || cpuKpiMainValue.value == null) return 'tone-slate'
  const v = cpuKpiMainValue.value
  if (v >= 90) return 'tone-crit'
  if (v >= 70) return 'tone-warn'
  if (v < 10) return 'tone-slate'
  return 'tone-good'
})
const cpuStatusLabel = computed(() => {
  if (!cpuUsage.value?.data_available || cpuKpiMainValue.value == null) return 'Indisponible'
  const v = cpuKpiMainValue.value
  if (v >= 90) return 'Critique'
  if (v >= 70) return 'Attention'
  if (v < 10) return 'Idle'
  return 'Normal'
})

const sessionsKpiTone = computed(() => {
  if (!sessions.value?.data_available) return 'tone-info'
  const total = sessions.value.total
  const max = sessions.value.max_sessions
  if (total == null || max == null || max <= 0) return 'tone-slate'
  const pctUse = (total / max) * 100
  if (pctUse >= 90) return 'tone-crit'
  if (pctUse >= 75) return 'tone-warn'
  return 'tone-good'
})
const sessionsStatusLabel = computed(() => {
  if (!sessions.value?.data_available) return 'Indisponible'
  const total = sessions.value.total
  const max = sessions.value.max_sessions
  if (total == null || max == null || max <= 0) return 'Réel'
  const pctUse = (total / max) * 100
  if (pctUse >= 90) return 'Critique'
  if (pctUse >= 75) return 'Attention'
  return 'Normal'
})

const cacheKpiTone = computed(() => {
  if (!bufferCache.value?.hit_ratio && bufferCache.value?.hit_ratio !== 0) return !cache.value?.data_available ? 'tone-info' : 'tone-slate'
  if (envLabel.value === 'Test') return 'tone-slate'
  const v = bufferCache.value.hit_ratio
  if (v == null) return 'tone-info'
  if (v < 85) return 'tone-crit'
  if (v < 95) return 'tone-warn'
  return 'tone-good'
})
const cacheStatusLabel = computed(() => {
  if (!cache.value?.data_available) return 'Indisponible'
  const v = bufferCache.value?.hit_ratio
  if (v == null) return 'Indisponible'
  if (envLabel.value === 'Test') return 'Non-production'
  if (v < 85) return 'Critique'
  if (v < 95) return 'Attention'
  return 'Normal'
})

const txKpiTone = computed(() => !perfMetrics.value?.data_available ? 'tone-info' : 'tone-slate')
const txStatusLabel = computed(() => {
  if (!perfMetrics.value?.data_available) return 'Indisponible'
  const t = perfMetrics.value.transactions_per_sec
  if (t == null) return 'Indisponible'
  if (t <= 0) return 'Idle'
  return 'Réel'
})

const ALL_COLLECTION_DOMAINS = ['connectivity','instance','capacity','sessions','waits','jobs','locks','storage','backup','alerts','objects','security','licenses','performance','logging','recommendations']
async function load() {
  ui.setLoading(t('supervision.loading'))
  try {
    const [tgt, st] = await Promise.all([getTarget(targetId), getLatestTargetState(targetId).catch(() => null)])
    target.value = tgt; latest.value = st; ui.setSuccess()
  } catch (e) { ui.setError(e instanceof Error ? e.message : t('common.error')) }
}
async function loadWithCollect() {
  ui.setLoading(t('supervision.loading'))
  try {
    await collectTargetMonitoring(targetId, { domains: ALL_COLLECTION_DOMAINS, timeout_seconds: 20 }).catch(() => {})
    const [tgt, st] = await Promise.all([getTarget(targetId), getLatestTargetState(targetId).catch(() => null)])
    target.value = tgt; latest.value = st; ui.setSuccess()
  } catch (e) { ui.setError(e instanceof Error ? e.message : t('common.error')) }
}
async function refresh() {
  refreshing.value = true
  try { await collectTargetMonitoring(targetId, { domains: ALL_COLLECTION_DOMAINS, timeout_seconds: 20 }).catch(() => {}); await load() }
  finally { refreshing.value = false }
}
function goNav(item: { route?: string }) { if (item.route) router.push({ name: item.route, params: { targetId } }) }
function openScoreDialog() { scoreTab.value = 'overview'; scoreDialogVisible.value = true }

onMounted(() => {
  if (route.query?.collected === '1') {
    void load().finally(() => {
      const q = { ...route.query }
      delete (q as Record<string, unknown>).collected
      void router.replace({ query: q })?.catch?.(() => {})
    })
    return
  }
  void router.replace({ name: 'supervision-collect', params: { targetId }, query: { next: String(route.name || 'supervision-performance') } })
})
</script>

<template>
  <section class="detail-layout">
    <aside class="detail-sidebar">
      <div class="sidebar-brand">
        <div class="brand-mark" aria-hidden="true"><span class="brand-ring"></span><span class="brand-dot"></span></div>
        <div class="brand-text"><div class="brand-title">oradbmon</div><div class="brand-subtitle">{{ t('app.subtitle') }}</div></div>
      </div>
      <div class="nav-group-label">Navigation</div>
      <nav class="domain-nav" aria-label="Supervision navigation">
        <button v-for="item in navItems" :key="item.id" type="button" class="domain-link" :class="{ active: item.id === 'performance' }" :disabled="!item.route" @click="goNav(item)">
          <i class="pi" :class="item.icon"></i><span>{{ item.label }}</span>
        </button>
      </nav>
      <div class="domain-nav-foot">
        <button type="button" class="back-link" @click="router.push({ name: 'supervision' })"><i class="pi pi-arrow-left"></i><span>Retour au parc</span></button>
      </div>
    </aside>

    <main class="detail-main">
      <div v-if="ui.isLoading.value" class="state-box"><i class="pi pi-spin pi-spinner"></i><span>{{ t('supervision.loading') }}</span></div>
      <div v-else-if="ui.isError.value" class="state-box error"><Message severity="error" :closable="false">{{ ui.errorMessage.value }}</Message><Button :label="t('supervision.actions.retry')" icon="pi pi-refresh" @click="load" /></div>

      <template v-else-if="target">
        <header class="db-sticky-header">
          <div class="db-header-top">
            <div class="db-top-left">
              <div class="db-icon-box"><i class="pi pi-database"></i></div>
              <div class="db-ident"><h1 class="db-name">{{ target.name }}</h1><span class="db-dot">•</span><span class="env-badge">{{ envLabel }}</span></div>
            </div>
            <div class="db-top-center">
              <div class="score-hover-wrap" @mouseenter="scoreHover = true" @mouseleave="scoreHover = false" @focusout="onScoreHoverFocusOut">
                <button type="button" class="score-block score-block-btn" aria-haspopup="dialog" :aria-expanded="scoreDialogVisible" aria-describedby="perf-score-hover-card" aria-label="Voir le détail du score de santé" @click="openScoreDialog" @focus="scoreHover = true">
                  <div class="score-value">{{ scoreValue }}<template v-if="scoreValue !== '—'">%</template></div>
                  <div class="score-sub">
                    <div class="score-title">Score de Santé</div>
                    <div class="score-bar"><div class="score-bar-fill" :style="{ width: scoreBarWidth }"></div></div>
                    <div class="score-chip">{{ scoreChip }}</div>
                  </div>
                </button>
                <div v-show="scoreHover" id="perf-score-hover-card" class="score-hover-card" role="dialog" aria-label="Détail du score de santé">
                  <div class="hover-top"><div><div class="hover-score-row"><span class="hover-score">{{ scoreValue }}<template v-if="scoreValue !== '—'">%</template></span><i class="pi pi-exclamation-triangle hover-score-icon"></i></div><p class="hover-label">Score de Santé Global</p></div><span class="hover-status">{{ scoreStatus }}</span></div>
                  <p class="hover-desc">Ce score évalue l'état global de votre base Oracle selon {{ globalHealth.valid_views_count ?? 0 }} indicateurs pondérés par criticité.</p>
                  <div class="hover-verdict"><p class="hover-verdict-title">{{ verdictLabel }}<template v-if="globalHealth.verdict_bounded">. Domaine(s) : {{ verdictDomains }}</template></p><p class="hover-verdict-text">Le score chiffré reste la mesure exacte. Le verdict global est limité à {{ scoreStatus }} tant qu'un domaine essentiel reste critique ou plafonné.</p></div>
                  <div class="hover-repart"><p class="hover-repart-title">Répartition</p><div class="hover-repart-row"><span class="left"><i class="pi pi-times-circle crit"></i><span>Domaines critiques <span v-if="scoreSummary.criticalCount" class="muted">— {{ scoreSummary.criticalNames }}</span></span></span><span class="val crit">{{ scoreSummary.criticalCount }}</span></div><div class="hover-repart-row"><span class="left"><i class="pi pi-exclamation-circle warn"></i><span>Domaines en attention</span></span><span class="val warn">{{ scoreSummary.warnCount }}</span></div><div class="hover-repart-row"><span class="left"><i class="pi pi-check-circle good"></i><span>Domaines bons</span></span><span class="val good">{{ scoreSummary.goodOnlyCount }}</span></div><div class="hover-repart-row"><span class="left"><i class="pi pi-check-circle good"></i><span>Domaines excellents</span></span><span class="val good">{{ scoreSummary.excellentCount }}</span></div></div>
                  <div class="hover-sep"></div>
                  <button type="button" class="hover-calc-btn" @click="scoreDialogVisible = true; scoreTab = 'calculation'; scoreHover = false"><i class="pi pi-info-circle"></i><span>Comment est-il calculé ?</span></button>
                  <p class="hover-foot">Score calculé à chaque actualisation basé sur les métriques système Oracle</p>
                </div>
              </div>
            </div>
            <div class="db-top-right">
              <div class="header-actions">
                <button type="button" class="ghost-btn" disabled aria-label="Exporter en CSV"><i class="pi pi-file-excel"></i><span>CSV</span></button>
                <button type="button" class="ghost-btn danger" disabled aria-label="Générer un rapport PDF de performance" title="Générer un rapport PDF de performance"><i class="pi pi-file-pdf"></i><span>PDF</span></button>
              </div>
              <div class="update-block">
                <div class="update-line"><i class="pi pi-clock"></i><span>Actualisé {{ fmtRelative(lastCheck) }}</span></div>
                <div class="update-controls">
                  <button type="button" class="mode-btn" disabled><span>Actualisation : Manuel</span><i class="pi pi-chevron-down"></i></button>
                  <button type="button" class="refresh-btn" :disabled="refreshing" @click="refresh" aria-label="Actualiser"><i class="pi" :class="refreshing ? 'pi-spin pi-spinner' : 'pi-refresh'"></i></button>
                </div>
              </div>
            </div>
          </div>
          <div class="db-header-bottom">
            <div class="meta-row">
              <span class="meta-item"><span class="meta-label">Version :</span> <strong>{{ dbVersion }}</strong></span>
              <span class="meta-sep">|</span>
              <span class="meta-item"><i class="pi pi-clock meta-ico"></i><span class="meta-label">Disponibilité :</span> <strong>{{ uptimeLabel }}</strong></span>
            </div>
          </div>
        </header>

        <div class="detail-content">
          <section class="perf-hero-card panel" aria-labelledby="perf-hero-title">
            <div class="perf-hero-bar" :class="perfScoreTone" :style="{ width: barWidth(perfScore) }"></div>
            <div class="perf-hero-body">
              <div class="perf-hero-head">
                <div class="perf-hero-left">
                  <h2 id="perf-hero-title" class="perf-hero-title"><i class="pi pi-chart-line perf-hero-title-icon" aria-hidden="true"></i><span>Performance Oracle</span></h2>
                  <p class="perf-hero-sub">Analyse détaillée des métriques de performance et optimisation</p>
                </div>
                <div class="perf-hero-actions">
                  <div class="perf-hero-score perf-score-hover-wrap" @mouseenter="perfScoreHover = true" @mouseleave="perfScoreHover = false" @focusout="onPerfScoreHoverFocusOut">
                    <button type="button" class="perf-hero-score-btn" aria-describedby="perf-score-hero-hover-card" :aria-expanded="perfScoreHover" @focus="perfScoreHover = true" @click="perfScoreHover = !perfScoreHover">
                      <div class="perf-hero-score-label">Score de performance <i class="pi pi-question-circle" aria-hidden="true"></i></div>
                      <div class="perf-hero-score-value" :class="perfScoreTone">{{ scorePercent(perfScore) }}</div>
                    </button>
                    <div v-show="perfScoreHover" id="perf-score-hero-hover-card" class="score-hover-card perf-score-hover-card" role="dialog" aria-label="Détail du score de performance">
                      <div class="hover-top">
                        <div>
                          <div class="hover-score-row">
                            <span class="hover-score" :class="perfScoreStatusTone">{{ perfScore == null ? '—' : Math.round(perfScore) }}<template v-if="perfScore != null">%</template></span>
                            <i class="pi hover-score-icon" :class="perfScoreStatusTone === 'good' ? 'pi-check-circle' : perfScoreStatusTone === 'warn' ? 'pi-exclamation-triangle' : perfScoreStatusTone === 'crit' ? 'pi-times-circle' : 'pi-chart-line'" :style="{ color: perfScoreStatusTone === 'good' ? '#16a34a' : perfScoreStatusTone === 'warn' ? '#ca8a04' : perfScoreStatusTone === 'crit' ? '#dc2626' : '#6b7280' }"></i>
                          </div>
                          <p class="hover-label">Score de Performance</p>
                        </div>
                        <span class="hover-status perf-score-status" :class="perfScoreStatusTone">{{ perfScoreStatusLabel }}</span>
                      </div>
                      <p class="perf-score-hover-desc">Ce score évalue la performance de votre base via 5 critères : réactivité, mémoire, I/O, SQL et contention.</p>
                      <div class="perf-score-breakdown">
                        <p class="perf-score-breakdown-title">Répartition</p>
                        <div v-for="item in perfBreakdownHoverRows" :key="item.name" class="perf-score-breakdown-row">
                          <div class="perf-score-breakdown-left">
                            <i class="pi" :class="item.icon" :style="{ color: item.tone === 'good' ? '#16a34a' : item.tone === 'warn' ? '#ca8a04' : item.tone === 'crit' ? '#dc2626' : '#9ca3af' }"></i>
                            <span class="perf-score-breakdown-name">{{ item.name }}</span>
                          </div>
                          <span class="perf-score-breakdown-val" :class="item.tone">{{ item.valueLabel }}</span>
                        </div>
                      </div>
                      <div class="perf-score-hover-sep"></div>
                      <button type="button" class="hover-calc-btn perf-score-calc-btn" @click="perfScoreDialogVisible = true; perfScoreDialogTab = 'calculation'; perfScoreHover = false">
                        <i class="pi pi-question-circle"></i><span>Comment est-il calculé ?</span>
                      </button>
                      <p class="hover-calc-note perf-score-calc-note">Score recalculé à chaque actualisation</p>
                    </div>
                  </div>
                  <button type="button" class="hero-btn hero-btn-csv" disabled title="Exporter les données de performance en CSV"><i class="pi pi-file-excel" aria-hidden="true"></i><span class="hero-btn-text">CSV</span></button>
                  <button type="button" class="hero-btn hero-btn-pdf" disabled title="Générer un rapport PDF de performance"><i class="pi pi-file-pdf" aria-hidden="true"></i><span class="hero-btn-text">PDF</span></button>
                  <button type="button" class="hero-btn hero-btn-icon" title="Actualiser les données" aria-label="Actualiser les données" :disabled="refreshing" @click="load"><i class="pi pi-refresh" :class="{ 'pi-spin': refreshing }" aria-hidden="true"></i></button>
                </div>
              </div>

              <div class="perf-kpi-grid">
                <article class="perf-kpi" :class="sgaKpiTone">
                  <div class="perf-kpi-top"><p class="perf-kpi-label">Utilisation SGA</p><span class="perf-kpi-badge" :class="sgaKpiTone">{{ sgaStatusLabel }}</span></div>
                  <div class="perf-kpi-main"><div><div class="perf-kpi-value">{{ pct(sga?.used_pct ?? null) }}</div><p class="perf-kpi-sub">{{ sizeText(sga?.used_formatted) }} / {{ sizeText(sga?.total_formatted) }} (Libre: {{ sizeText(sga?.free_formatted) }})</p></div><div class="perf-kpi-icon"><i class="pi pi-database" aria-hidden="true"></i></div></div>
                  <div class="perf-kpi-bar"><div class="perf-kpi-fill" :class="sgaKpiTone" :style="{ width: barWidth(sga?.used_pct ?? null) }"></div></div>
                </article>

                <article class="perf-kpi" :class="pgaKpiTone">
                  <div class="perf-kpi-top"><p class="perf-kpi-label">Utilisation PGA</p><span class="perf-kpi-badge" :class="pgaKpiTone">{{ pgaStatusLabel }}</span></div>
                  <div class="perf-kpi-main"><div><div class="perf-kpi-value">{{ pct(pga?.used_pct ?? null) }}</div><p class="perf-kpi-sub">{{ sizeText(pga?.allocated_formatted) }} / {{ sizeText(pga?.target_formatted) }} (Marge: {{ pgaMarginText }})</p><p class="perf-kpi-note">Limite: {{ sizeText(pga?.limit_formatted) }}</p></div><div class="perf-kpi-icon"><i class="pi pi-server" aria-hidden="true"></i></div></div>
                  <div class="perf-kpi-bar"><div class="perf-kpi-fill" :class="pgaKpiTone" :style="{ width: barWidth(pga?.used_pct ?? null) }"></div></div>
                </article>

                <article class="perf-kpi" :class="cpuKpiTone">
                  <div class="perf-kpi-top"><p class="perf-kpi-label">{{ cpuKpiLabel }}</p><span class="perf-kpi-badge" :class="cpuKpiTone">{{ cpuStatusLabel }}</span></div>
                  <div class="perf-kpi-main"><div><div class="perf-kpi-value">{{ pct(cpuKpiMainValue) }}</div><p class="perf-kpi-tiny">Depuis le démarrage</p><p class="perf-kpi-sub">{{ cpuKpiSubLabel }}: {{ pct(cpuKpiSubValue) }}</p><p v-if="cpuKpiNote" class="perf-kpi-tiny">{{ cpuKpiNote }}</p></div><div class="perf-kpi-icon"><i class="pi pi-microchip" aria-hidden="true"></i></div></div>
                  <div class="perf-kpi-bar"><div class="perf-kpi-fill" :class="cpuKpiTone" :style="{ width: barWidth(cpuKpiMainValue) }"></div></div>
                </article>

                <article class="perf-kpi" :class="sessionsKpiTone">
                  <div class="perf-kpi-top"><p class="perf-kpi-label">Sessions</p><span class="perf-kpi-badge" :class="sessionsKpiTone">{{ sessionsStatusLabel }}</span></div>
                  <div class="perf-kpi-main"><div><div class="perf-kpi-value">{{ fmtInt(sessions?.total ?? null) }}/{{ fmtInt(sessions?.max_sessions ?? null) }}</div><p class="perf-kpi-sub">{{ fmtInt(sessions?.total ?? null) }} connectées / {{ fmtInt(sessions?.max_sessions ?? null) }} max</p><p class="perf-kpi-sub perf-kpi-sessions"><span class="dot-green">● {{ fmtInt(sessions?.active ?? null) }} actives</span><span class="dot-gray">● {{ fmtInt(sessions?.inactive ?? null) }} inactives</span></p></div><div class="perf-kpi-icon"><i class="pi pi-users" aria-hidden="true"></i></div></div>
                </article>

                <article class="perf-kpi" :class="cacheKpiTone">
                  <div class="perf-kpi-top"><p class="perf-kpi-label">Cache Hit Ratio</p><span class="perf-kpi-badge" :class="cacheKpiTone">{{ cacheStatusLabel }}</span></div>
                  <div class="perf-kpi-main"><div><div class="perf-kpi-value">{{ pct(bufferCache?.hit_ratio ?? null) }}</div><p class="perf-kpi-sub">Lectures mémoire vs disque</p></div><div class="perf-kpi-icon"><i class="pi pi-bolt" aria-hidden="true"></i></div></div>
                  <div class="perf-kpi-bar"><div class="perf-kpi-fill" :class="cacheKpiTone" :style="{ width: barWidth(bufferCache?.hit_ratio ?? null) }"></div></div>
                </article>

                <article class="perf-kpi" :class="txKpiTone">
                  <div class="perf-kpi-top"><p class="perf-kpi-label">Transactions</p><span class="perf-kpi-badge" :class="txKpiTone">{{ txStatusLabel }}</span></div>
                  <div class="perf-kpi-main"><div><div class="perf-kpi-value">{{ fmt(perfMetrics?.transactions_per_sec ?? null, 2) }}/s</div><p class="perf-kpi-sub">commits + rollbacks</p></div><div class="perf-kpi-icon"><i class="pi pi-chart-line" aria-hidden="true"></i></div></div>
                </article>
              </div>
            </div>
          </section>

          <section class="perf-tabs panel">
            <div class="tab-bar" role="tablist" aria-label="Performance tabs">
              <button v-for="tab in perfTabs" :key="tab.id" type="button" role="tab" :aria-selected="activeTab === tab.id" :class="['tab-btn', { active: activeTab === tab.id }]" @click="activeTab = tab.id">
                <span>{{ tab.label }}</span>
              </button>
            </div>

            <div class="tab-content">
              <!-- OVERVIEW -->
              <div v-if="activeTab === 'overview'" class="tab-pane">
                <div class="two-col">
                  <article class="content-card with-sep">
                    <div class="card-head">
                      <h3><i class="pi pi-wave-pulse head-ico" aria-hidden="true"></i><span>Indicateurs de santé</span></h3>
                      <p class="head-desc">Chaque indicateur mesure un aspect clé de la performance Oracle. Plus le score est élevé, meilleure est la santé.</p>
                    </div>
                    <div class="health-list">
                      <div v-for="h in healthRows" :key="h.key" class="health-row" :class="`t-${h.tone}`">
                        <div class="health-top">
                          <div class="health-label"><i class="pi" :class="h.icon" aria-hidden="true"></i><span>{{ h.label }}</span></div>
                          <span class="health-val">{{ h.value.toFixed(1) }}%</span>
                        </div>
                        <div class="health-bar"><div class="health-fill" :style="{ width: barWidth(h.value) }"></div></div>
                        <p class="health-desc">{{ h.desc }}</p>
                      </div>
                    </div>
                    <div class="legend-row"><span><i class="lg good"></i>Optimal</span><span><i class="lg warn"></i>Attention</span><span><i class="lg watch"></i>Surveillance</span><span><i class="lg crit"></i>Critique</span></div>
                  </article>

                  <article class="content-card with-sep">
                    <div class="card-head"><h3>Métriques temps réel</h3></div>
                    <div class="metric-rows">
                      <div v-if="loadState.isDbIdle" class="idle-banner"><span class="idle-dot" aria-hidden="true"></span><span>Base inactive - Métriques non significatives</span></div>
                      <div v-for="row in metricRows" :key="row.key" class="metric-row" :class="`t-${row.tone}`">
                        <div class="mr-left">
                          <i class="pi mr-icon" :class="row.icon" aria-hidden="true"></i>
                          <div>
                            <p class="mr-label">{{ row.label }}</p>
                            <p class="mr-desc">{{ row.desc }}<span v-if="row.suffix" class="mr-suffix">{{ row.suffix }}</span></p>
                          </div>
                        </div>
                        <div class="mr-right">
                          <div class="mr-value-block">
                            <p class="mr-value">{{ row.valueText }}</p>
                            <p class="mr-unit">{{ row.unit }}</p>
                          </div>
                          <span class="m-badge" :class="`t-${row.badgeTone}`">{{ row.badgeText }}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                </div>

                <div class="two-col mt16">
                  <article class="content-card with-sep">
                    <div class="card-head row">
                      <h3>Top consommateurs de ressources
                        <span class="hd-pill green">{{ fmtInt(sessions?.truly_active ?? sessions?.active ?? 0) }} actives</span>
                        <span v-if="(sessions?.waiting ?? 0) > 0" class="hd-pill blue">{{ sessions?.waiting }} en attente</span>
                        <span class="hd-pill gray">{{ fmtInt(sessions?.total ?? 0) }} total</span>
                      </h3>
                    </div>
                    <div v-if="topConsumers.length" class="cons-wrap">
                      <table class="cons-table">
                        <thead>
                          <tr><th>SID</th><th>Utilisateur</th><th>Programme</th><th>Événement</th><th>Classe d'attente</th></tr>
                        </thead>
                        <tbody>
                          <tr v-for="(row, index) in topConsumers" :key="`${row.sid}-${index}`">
                            <td class="mono">{{ row.sid ?? '—' }}</td>
                            <td>{{ row.username ?? '—' }}</td>
                            <td>{{ row.program ?? '—' }}</td>
                            <td>{{ row.event ?? '—' }}</td>
                            <td>{{ row.wait_class ?? '—' }}</td>
                          </tr>
                        </tbody>
                      </table>
                      <p v-if="consumersLimited" class="cons-note"><i class="pi pi-info-circle" aria-hidden="true"></i><span>Seules les {{ topConsumers.length }} sessions les plus consommatrices (par PGA) sont affichées sur {{ sessions?.total ?? 0 }} au total. Les compteurs ci-dessus couvrent l'ensemble des sessions.</span></p>
                    </div>
                    <div v-else class="empty-panel"><i class="pi pi-users"></i><p>Aucune session utilisateur</p></div>
                  </article>
                  <article class="content-card with-sep">
                    <div class="card-head">
                      <h3><i class="pi pi-lightbulb head-ico" aria-hidden="true"></i><span>Recommandations Performance</span><span class="hd-pill gray">{{ recommendations.length }}</span></h3>
                      <p class="head-desc">Synthèse des recommandations issues de l'analyse Performance (mémoire, SQL, CPU, I/O, réactivité). Cliquez sur "Voir le script SQL" pour le détail technique.</p>
                    </div>
                    <div v-if="sortedRecommendations.length" class="reco-list">
                      <div v-for="(rec, index) in sortedRecommendations" :key="`${rec.category}-${index}`" class="reco-item" :class="severityKey(rec)">
                        <i class="pi pi-eye reco-eye" aria-hidden="true"></i>
                        <div class="reco-body">
                          <p class="reco-title">{{ rec.title ?? rec.category }}</p>
                          <p class="reco-desc">{{ rec.description ?? '—' }}</p>
                          <div class="reco-action-row"><span class="reco-action-label">Action recommandée:</span><span class="reco-action-val">{{ rec.action ?? '—' }}</span></div>
                          <button v-if="rec.sql_script" type="button" class="reco-script-btn" :aria-expanded="openScriptTitle === (rec.title ?? '')" @click="toggleScript(rec.title ?? '')"><i class="pi pi-code" aria-hidden="true"></i><span>Voir le script SQL</span><i class="pi pi-chevron-down reco-script-chevron" :class="{ open: openScriptTitle === (rec.title ?? '') }" aria-hidden="true"></i></button>
                          <div v-if="rec.sql_script && openScriptTitle === (rec.title ?? '')" class="reco-script-panel">
                            <div class="reco-script-toolbar">
                              <span class="reco-script-label">Script guidé — vérification puis application</span>
                              <button type="button" class="reco-script-copy" title="Copier le script" aria-label="Copier le script" @click="copyRecoScript(rec.sql_script)"><i class="pi pi-copy" aria-hidden="true"></i></button>
                            </div>
                            <pre class="reco-script-pre">{{ rec.sql_script }}</pre>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div v-else class="empty-panel small"><i class="pi pi-check-circle"></i><p>Aucune recommandation disponible</p></div>
                  </article>
                </div>
              </div>

              <!-- MEMORY -->
              <div v-else-if="activeTab === 'memory'" class="tab-pane">
                <div class="two-col">
                  <article class="content-card">
                    <div class="card-head"><h3>System Global Area (SGA)</h3></div>
                    <div class="mem-top"><span>Utilisation</span><span class="mem-pct">{{ pct(sga?.used_pct ?? null) }}</span></div>
                    <div class="big-bar"><div :style="{ width: barWidth(sga?.used_pct ?? null) }"></div></div>
                    <div class="mem-scale"><span>{{ sizeText(sga?.used_formatted) }}</span><span>{{ sizeText(sga?.total_formatted) }}</span></div>
                    <div class="kv-grid four">
                      <div class="kv"><span>Cible configurée</span><strong>{{ sizeText(sga?.effective_target_formatted) }}</strong></div>
                      <div class="kv"><span>Taille maximale</span><strong>{{ sizeText(sga?.max_formatted) }}</strong></div>
                      <div class="kv"><span>Libre</span><strong>{{ sizeText(sga?.free_formatted) }}</strong></div>
                      <div class="kv"><span>Utilisation</span><strong>{{ pct(sga?.used_pct ?? null) }}</strong></div>
                    </div>
                    <h4 class="sub-title">Composants principaux</h4>
                    <div v-if="sgaComponents.length" class="comp-list">
                      <div v-for="c in sgaComponents" :key="c.name" class="comp-row"><div><div class="comp-name">{{ c.name }}</div><div class="comp-tag" v-if="c.resizable">Redimensionnable</div></div><div class="comp-size">{{ c.size }}</div></div>
                    </div>
                    <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Composants SGA non collectés</p></div>
                  </article>

                  <article class="content-card">
                    <div class="card-head"><h3>Utilisation PGA</h3></div>
                    <div class="mem-top"><span>Utilisation</span><span class="mem-pct good">{{ pct(pga?.used_pct ?? null) }}</span></div>
                    <div class="big-bar good"><div :style="{ width: barWidth(pga?.used_pct ?? null) }"></div></div>
                    <div class="mem-scale"><span>{{ sizeText(pga?.allocated_formatted) }} / {{ sizeText(pga?.target_formatted) }} (Marge: {{ pgaMarginText }})</span><span></span></div>
                    <div class="kv-grid two">
                      <div class="kv"><span>Cible (PGA_AGGREGATE_TARGET)</span><strong>{{ sizeText(pga?.target_formatted) }}</strong></div>
                      <div class="kv"><span>Alloué (Total PGA allocated)</span><strong>{{ sizeText(pga?.allocated_formatted) }}</strong></div>
                      <div class="kv"><span>En cours (Total PGA inuse)</span><strong>{{ sizeText(pga?.in_use_formatted) }}</strong></div>
                      <div class="kv"><span>Limite (PGA_AGGREGATE_LIMIT)</span><strong>{{ sizeText(pga?.limit_formatted) }}</strong></div>
                      <div class="kv"><span>Maximum historique (depuis démarrage)</span><strong>{{ sizeText(pga?.max_allocated_formatted) }}</strong></div>
                      <div class="kv"><span>Mémoire libérable</span><strong>{{ sizeText(pga?.freeable_formatted) }}</strong></div>
                    </div>
                    <h4 class="sub-title">Statistiques Workarea</h4>
                    <div class="workarea"><div class="wa-top"><span class="wa-pct">{{ pct(pga?.workarea.optimal_pct ?? null) }} Optimal</span></div><p>{{ pga?.workarea.optimal_pct == null ? 'Statistiques indisponibles' : 'Opérations exécutées en mémoire' }}</p><div class="wa-bar"><div class="wa-opt" :style="{ width: barWidth(pga?.workarea.optimal_pct ?? null) }"></div></div><div class="wa-legend"><span><i class="lg good"></i>Optimal</span><span><i class="lg warn"></i>One-pass</span><span><i class="lg crit"></i>Multi-pass</span></div></div>
                    <h4 class="sub-title">Distribution mémoire</h4>
                    <div class="dist-bar"><div class="dist-used" :style="{ width: barWidth(pga?.used_pct ?? null) }"></div></div>
                    <div class="dist-legend"><span><i class="lg blue"></i>Alloué: {{ sizeText(pga?.allocated_formatted) }}</span><span><i class="lg gray"></i>Libre: {{ sizeText(pga?.freeable_formatted) }}</span></div>
                  </article>
                </div>
              </div>

              <!-- CPU -->
              <div v-else-if="activeTab === 'cpu'" class="tab-pane">
                <div class="info-banner warn"><i class="pi pi-info-circle"></i><div><strong>{{ cpuUsage?.no_db_time ? 'Base inactive - métriques non significatives' : 'Métriques CPU collectées' }}</strong><p>{{ cpuUsage?.no_db_time ? 'Transactions < 2/s : les métriques CPU sont indicatives uniquement.' : 'Les valeurs proviennent des compteurs Oracle et de la charge CPU observée.' }}</p></div></div>
                <div class="two-col">
                  <article class="content-card">
                    <div class="card-head"><h3>Métriques CPU</h3></div>
                    <div class="cpu-gauge"><div class="cpu-gauge-value">{{ pct(cpuUsage?.host_cpu_pct ?? null) }}</div><div class="cpu-gauge-label">Utilisation CPU</div></div>
                    <div class="cpu-metrics">
                      <div class="cpu-metric"><div class="cm-top"><span>CPU Hôte</span><strong>{{ pct(cpuUsage?.host_cpu_pct ?? null) }}</strong></div><div class="cm-bar"><div :style="{ width: barWidth(cpuUsage?.host_cpu_pct ?? null) }"></div></div></div>
                      <div class="cpu-metric"><div class="cm-top"><span>DB CPU Time</span><strong>{{ pct(cpuUsage?.db_cpu_ratio ?? null) }}</strong></div><div class="cm-bar"><div :style="{ width: barWidth(cpuUsage?.db_cpu_ratio ?? null) }"></div></div></div>
                      <div class="cpu-metric"><div class="cm-top"><span>Wait Time</span><strong>{{ pct(cpuUsage?.db_wait_ratio ?? null) }}</strong></div><div class="cm-bar warn"><div :style="{ width: barWidth(cpuUsage?.db_wait_ratio ?? null) }"></div></div></div>
                    </div>
                    <div class="kv-grid two mt16">
                      <div class="kv"><span>Temps de réponse</span><strong>—</strong></div>
                      <div class="kv"><span>CPU par seconde</span><strong>{{ fmt(cpuUsage?.cpu_usage_per_sec ?? null, 2) }}</strong></div>
                    </div>
                  </article>

                  <article class="content-card advanced-card">
                    <div class="card-head"><h3>Indicateurs Avancés</h3><span class="small-note warn-note"><i class="pi pi-info-circle"></i>{{ advanced?.data_available ? 'Données collectées' : 'Données indisponibles' }}</span></div>
                    <div class="aas-card">
                      <div class="aas-title">Sessions Actives Moyennes (AAS)</div>
                      <div class="aas-value">{{ fmt(advanced?.aas ?? null, 2) }} <small>AAS / CPU = {{ fmt(advanced?.aas_ratio ?? null, 2) }}%</small></div>
                      <div class="aas-scale"><span>0</span><span>Efficace | Saturé</span><span>2+</span></div>
                      <div class="aas-bar"><div class="aas-fill" :style="{ width: barWidth(advanced?.aas_ratio ?? null) }"></div></div>
                      <div class="kv-grid stats mt12"><div class="kv center"><span>AAS</span><strong>{{ fmt(advanced?.aas ?? null, 2) }}</strong></div><div class="kv center"><span>Nombre de CPUs</span><strong>{{ fmtInt(advanced?.cpu_count ?? null) }}</strong></div><div class="kv center"><span>Ratio AAS/CPU</span><strong>{{ fmt(advanced?.aas_ratio ?? null, 2) }}%</strong></div></div>
                    </div>
                    <div class="dbtime-card"><div class="dbtime-head"><span>DB Time</span><strong>{{ fmt(advanced?.db_time_per_sec ?? null, 2) }} sec/sec</strong></div><p>Temps total passé à traiter des requêtes (CPU + Wait). Métrique clé de charge Oracle.</p></div>
                    <div class="interp-block"><h4>Interprétation</h4><p class="interp">{{ advanced?.data_available ? 'La charge Oracle est mesurée à partir du DB Time et du nombre de sessions actives moyennes rapporté au nombre de CPUs.' : 'Les métriques avancées ne sont pas disponibles pour cette collecte.' }}</p></div>
                    <div class="wait-block">
                      <div class="card-head"><h3>Répartition des Attentes <span class="muted">(hors Idle)</span></h3></div>
                      <div v-if="waitRows.length" class="wait-list">
                        <div v-for="row in waitRows" :key="row.label" class="wait-row"><span class="wait-label">{{ row.label }}</span><div class="wait-bar"><div :style="{ width: barWidth(row.pct), background: row.color }"></div></div><span class="wait-val">{{ pct(row.pct) }}</span></div>
                      </div>
                      <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucune attente collectée</p></div>
                      <div v-if="waitRows.length" class="wait-legend"><span v-for="row in waitRows" :key="`legend-${row.label}`"><i class="lg" :style="{ background: row.color }"></i>{{ row.label }}</span></div>
                    </div>
                  </article>
                </div>

                <article class="content-card mt16">
                  <div class="card-head row"><h3>Top Sessions par CPU</h3></div>
                  <div v-if="topSessions.length" class="comp-list">
                    <div v-for="(row, index) in topSessions" :key="`${row.sid}-${index}`" class="comp-row"><div><div class="comp-name">{{ row.username ?? '—' }}</div><div class="comp-tag">{{ row.program ?? row.event ?? '—' }}</div></div><div class="comp-size">{{ row.wait_class ?? '—' }}</div></div>
                  </div>
                  <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucune session consommatrice détectée</p></div>
                  <div class="card-head row mt16"><h3>Top SQL par consommation CPU</h3><span class="muted">Cumul</span></div>
                  <div v-if="topSql.length" class="comp-list">
                    <div v-for="(row, index) in topSql" :key="`${row.sql_id}-${index}`" class="comp-row"><div><div class="comp-name">{{ row.sql_id ?? '—' }}</div><div class="comp-tag">{{ row.schema ?? row.sql_text ?? '—' }}</div></div><div class="comp-size">{{ fmt(row.cpu_seconds ?? null, 1) }} s</div></div>
                  </div>
                  <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucune donnée CPU disponible</p></div>
                </article>
              </div>

              <!-- IO & CACHE -->
              <div v-else-if="activeTab === 'io'" class="tab-pane">
                <div class="info-banner info"><i class="pi pi-info-circle"></i><div><strong>{{ ioStats?.data_available ? 'Statistiques I/O cumulées depuis le démarrage de l’instance.' : 'Statistiques I/O indisponibles pour cette collecte.' }}</strong></div></div>
                <div class="two-col">
                  <article class="content-card">
                    <div class="card-head row"><h3>Buffer Cache</h3><span class="status-pill info">{{ cache?.data_available ? 'Réel' : 'Indisponible' }}</span></div>
                    <div class="cache-hit"><span>Hit Ratio</span><strong>{{ pct(bufferCache?.hit_ratio ?? null) }}</strong></div>
                    <div class="big-bar blue"><div :style="{ width: barWidth(bufferCache?.hit_ratio ?? null) }"></div></div>
                    <p class="cache-desc">Pourcentage de lectures satisfaites depuis le cache mémoire</p>
                    <div class="kv-grid three mt12">
                      <div class="kv"><span>Lectures logiques</span><strong>{{ fmtInt(bufferCache?.logical_reads ?? null) }}</strong></div>
                      <div class="kv"><span>Lectures physiques</span><strong>{{ fmtInt(bufferCache?.physical_reads ?? null) }}</strong></div>
                      <div class="kv"><span>Lectures évitées</span><strong>{{ fmtInt(bufferAvoided) }} ({{ pct(bufferCache?.hit_ratio ?? null) }})</strong></div>
                    </div>
                    <p class="small-note mt12">Valeurs cumulées depuis le démarrage de l'instance</p>
                    <div class="ok-note"><i class="pi pi-check-circle"></i>{{ cache?.data_available ? 'Taux de succès du cache mémoire mesuré depuis V$SYSSTAT.' : 'Aucune donnée de cache disponible.' }}</div>
                  </article>
                  <article class="content-card">
                    <div class="card-head row"><h3>Library Cache</h3><span class="status-pill info">{{ cache?.data_available ? 'Réel' : 'Indisponible' }}</span></div>
                    <div class="cache-hit"><span>Hit Ratio</span><strong>{{ pct(libraryCache?.hit_ratio ?? null) }}</strong></div>
                    <div class="big-bar blue"><div :style="{ width: barWidth(libraryCache?.hit_ratio ?? null) }"></div></div>
                    <p class="cache-desc">Pourcentage de requêtes SQL réutilisées sans recompilation</p>
                    <div class="kv-grid three mt12">
                      <div class="kv"><span>Pins (exécutions)</span><strong>{{ fmtInt(libraryCache?.pins ?? null) }}</strong></div>
                      <div class="kv"><span>Hits (réutilisations)</span><strong>{{ fmtInt(libraryCache?.hits ?? null) }}</strong></div>
                      <div class="kv"><span>Reloads (recompilations)</span><strong>{{ fmtInt(libraryCache?.reloads ?? null) }} ({{ pct(libraryReloadPct) }})</strong></div>
                    </div>
                    <p class="small-note mt12">Valeurs cumulées depuis le démarrage de l'instance</p>
                    <div class="ok-note"><i class="pi pi-check-circle"></i>{{ cache?.data_available ? 'Taux de réutilisation des plans SQL mesuré depuis V$LIBRARYCACHE.' : 'Aucune donnée de library cache disponible.' }}</div>
                  </article>
                </div>

                <article class="content-card mt16">
                  <div class="card-head"><h3>Activité I/O disque</h3></div>
                  <div class="io-stats">
                    <div class="io-stat"><div class="io-val blue">{{ fmtInt(ioStats?.physical_reads ?? null) }}</div><div class="io-lbl">Lectures physiques</div></div>
                    <div class="io-stat"><div class="io-val purple">{{ fmtInt(ioStats?.physical_writes ?? null) }}</div><div class="io-lbl">Écritures physiques</div></div>
                    <div class="io-stat"><div class="io-val green">{{ fmtInt(ioStats?.logical_reads ?? null) }}</div><div class="io-lbl">Lectures logiques</div></div>
                    <div class="io-stat"><div class="io-val">{{ pct(ioStats?.cache_hit_ratio ?? null) }}</div><div class="io-lbl">Hit Ratio I/O</div></div>
                  </div>
                  <h4 class="sub-title">Ratio Lectures / Écritures</h4>
                  <div class="ratio-bar"><div class="r-read" :style="{ width: barWidth(ioRatio.read) }"></div><div class="r-write" :style="{ width: barWidth(ioRatio.write) }"></div></div>
                  <div class="ratio-legend"><span><i class="lg blue"></i>Lectures: {{ pct(ioRatio.read) }}</span><span><i class="lg purple"></i>Écritures: {{ pct(ioRatio.write) }}</span></div>
                  <p class="small-note mt12">Valeurs cumulées depuis le démarrage de l'instance</p>
                </article>

                <article class="content-card mt16">
                  <div class="card-head"><h3>Top segments par I/O</h3></div>
                  <div v-if="topSegments.length" class="seg-list">
                    <div v-for="(segment, index) in topSegments" :key="`${segment.name}-${index}`" class="seg-row"><div class="seg-main"><div class="seg-name">{{ segment.name }}</div><div class="seg-meta">{{ segment.meta }}</div></div><div class="seg-stats"><div class="seg-total">{{ fmtInt(segment.total) }} <small>Total I/O</small></div><div class="seg-sub">Lectures: {{ fmtInt(segment.reads) }} · Écritures: {{ fmtInt(segment.writes) }}</div></div></div>
                  </div>
                  <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucun segment I/O collecté</p></div>
                  <p class="small-note mt12">Valeurs cumulées depuis le démarrage de l'instance</p>
                </article>
              </div>

              <!-- HELP -->
              <div v-else class="tab-pane">
                <article class="content-card">
                  <div class="guide-head">
                    <div><h3>Guide de Performance Oracle</h3><p>Guide complet • 12 modules • Du débutant à l'expert</p></div>
                    <div class="guide-meta"><span class="count-pill orange">12/12 sections ouvertes</span></div>
                  </div>
                  <div class="guide-toc">
                    <div class="toc-title">Sommaire - Cliquez pour naviguer</div>
                    <div class="toc-grid">
                      <a href="#g1" class="toc-item"><span>1</span>Glossaire Rapide</a>
                      <a href="#g2" class="toc-item"><span>2</span>Qu'est-ce que la Performance Oracle ?</a>
                      <a href="#g3" class="toc-item"><span>3</span>Pourquoi la Performance est Critique</a>
                      <a href="#g4" class="toc-item"><span>4</span>Architecture Mémoire Oracle</a>
                      <a href="#g5" class="toc-item"><span>5</span>Meilleures Pratiques</a>
                      <a href="#g6" class="toc-item"><span>6</span>Commandes SQL Essentielles</a>
                      <a href="#g7" class="toc-item"><span>7</span>Stratégies de Dimensionnement</a>
                      <a href="#g8" class="toc-item"><span>8</span>Scénarios d'Urgence</a>
                      <a href="#g9" class="toc-item"><span>9</span>Arbre de Décision</a>
                      <a href="#g10" class="toc-item"><span>10</span>Vérifier les Données oradbmon</a>
                      <a href="#g11" class="toc-item"><span>11</span>Checklist de Maintenance</a>
                      <a href="#g12" class="toc-item"><span>12</span>Questions Fréquentes</a>
                    </div>
                  </div>

                  <div class="guide-sections">
                    <section id="g1" class="gsec"><div class="gsec-head"><span class="gnum">1</span><h4>Glossaire Rapide</h4><span class="glevel beg">Débutant</span></div><div class="gbody glossary"><div class="gterm"><dt>SGA (System Global Area)</dt><dd>Zone mémoire partagée par tous les processus Oracle. Contient le Buffer Cache (blocs de données), le Shared Pool (plans SQL, dictionnaire) et le Redo Log Buffer. Dimensionnée par SGA_TARGET ou MEMORY_TARGET.</dd></div><div class="gterm"><dt>PGA (Program Global Area)</dt><dd>Zone mémoire privée de chaque processus serveur Oracle. Utilisée pour les tris (sort area), jointures hash et opérations temporaires. Dimensionnée par PGA_AGGREGATE_TARGET.</dd></div><div class="gterm"><dt>Buffer Cache</dt><dd>Sous-composant majeur de la SGA stockant les blocs de données en mémoire. Un Hit Ratio &gt; 95% signifie que la plupart des lectures évitent le disque.</dd></div><div class="gterm"><dt>Library Cache</dt><dd>Sous-composant du Shared Pool stockant les plans d'exécution SQL analysés. Un bon ratio de réutilisation évite les hard parse coûteux.</dd></div><div class="gterm"><dt>Hit Ratio (Taux de succès)</dt><dd>Pourcentage de demandes satisfaites depuis le cache mémoire sans accès disque. Objectif : &gt; 95% pour le Buffer Cache, &gt; 99% pour le Library Cache.</dd></div><div class="gterm"><dt>Wait Class</dt><dd>Classification Oracle des événements d'attente : User I/O, System I/O, Concurrency, Application, Configuration, Network, Commit, Administrative, Scheduler, Cluster, Other.</dd></div><div class="gterm"><dt>DB Time</dt><dd>Temps total passé par Oracle à traiter les requêtes utilisateurs. DB Time = CPU Time + Wait Time. Métrique principale de charge.</dd></div><div class="gterm"><dt>Sessions</dt><dd>Connexions utilisateur à la base de données, visibles dans V$SESSION. Chaque session consomme de la PGA et un slot PROCESSES.</dd></div><div class="gterm"><dt>Transactions Par Seconde (TPS)</dt><dd>Nombre de COMMIT/ROLLBACK par seconde. Indicateur clé de l'activité transactionnelle.</dd></div><div class="gterm"><dt>AWR (Automatic Workload Repository)</dt><dd>Référentiel Oracle collectant automatiquement les statistiques de performance. Les rapports AWR sont la référence pour l'analyse de performance.</dd></div><div class="gterm"><dt>Redo Log Buffer</dt><dd>Tampon circulaire en SGA enregistrant toutes les modifications avant écriture par LGWR dans les Redo Logs sur disque.</dd></div><div class="gterm"><dt>Hard Parse vs Soft Parse</dt><dd>Hard Parse = analyse complète d'une requête SQL — coûteux. Soft Parse = réutilisation d'un plan du Library Cache — rapide. Objectif : Soft Parse &gt; 95%.</dd></div></div></section>

                    <section id="g2" class="gsec"><div class="gsec-head"><span class="gnum">2</span><h4>Qu'est-ce que la Performance Oracle ?</h4><span class="glevel beg">Débutant</span></div><div class="gbody"><p>La performance Oracle mesure la capacité de la base de données à répondre rapidement et efficacement aux requêtes des utilisateurs. Elle repose sur l'équilibre entre les ressources mémoire, CPU, I/O disque et le nombre de sessions actives.</p><div class="gcard"><h5>Mémoire — SGA et PGA</h5><p>La SGA est la mémoire partagée : Buffer Cache pour les données, Shared Pool pour les plans SQL, Redo Log Buffer pour les transactions. La PGA est privée à chaque session pour les tris et jointures.</p></div><div class="gcard"><h5>CPU et I/O — Les ressources physiques</h5><p>Les processus Oracle consomment du CPU pour exécuter le SQL. Les I/O disque sont 100 à 1000 fois plus lents que la mémoire — le Buffer Cache existe pour limiter les accès disque.</p></div><div class="gcard"><h5>Sessions et Transactions — La charge applicative</h5><p>Chaque connexion consomme des ressources (PGA, CPU, slots). Le débit transactionnel (TPS) reflète l'activité réelle.</p></div></div></section>

                    <section id="g3" class="gsec"><div class="gsec-head"><span class="gnum">3</span><h4>Pourquoi la Performance est Critique</h4><span class="glevel beg">Débutant</span></div><div class="gbody"><div class="gcard warn"><h5>Impact sur la disponibilité</h5><p>L'erreur ORA-04031 (Shared Pool saturé) empêche toutes les nouvelles requêtes SQL. ORA-00018 bloque les nouvelles connexions.</p><ul><li>ORA-04031 : Shared Pool saturé — toutes les requêtes SQL échouent</li><li>ORA-00018 : sessions maximum — nouveaux utilisateurs refusés</li><li>Solution urgente : augmenter SGA_TARGET ou libérer les sessions inactives</li></ul></div><div class="gcard"><h5>Impact sur les temps de réponse</h5><p>Un Buffer Cache Hit Ratio &lt; 80% multiplie les temps de réponse. Un CPU &gt; 90% de manière prolongée génère des files d'attente.</p></div><div class="gcard"><h5>Impact sur la capacité de traitement</h5><p>Des requêtes SQL non optimisées consomment plus de CPU, mémoire et I/O que nécessaire. L'effet est cumulatif.</p></div></div></section>

                    <section id="g4" class="gsec"><div class="gsec-head"><span class="gnum">4</span><h4>Architecture Mémoire Oracle</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><p>L'instance Oracle organise sa mémoire en deux grandes zones : la SGA (partagée) et la PGA (privée par session).</p><pre class="arch">┌──────────────────────────────────────────────────────────┐
│                      INSTANCE ORACLE                      │
│  ┌──────────────── SGA (Partagée) ──────────────────┐    │
│  │  ┌─────────────┐  ┌──────────────────────────┐   │    │
│  │  │ Buffer Cache│  │ Shared Pool              │   │    │
│  │  │ (blocs data)│  │ ├─ Library Cache (SQL)   │   │    │
│  │  │             │  │ ├─ Dictionary Cache      │   │    │
│  │  └─────────────┘  └──────────────────────────┘   │    │
│  │  ┌───────────────┐ ┌──────────┐ ┌──────────┐    │    │
│  │  │ Redo Log Buf  │ │ Large Pool│ │ Java Pool│   │    │
│  │  └───────────────┘ └──────────┘ └──────────┘    │    │
│  └───────────────────────────────────────────────────┘    │
│  ┌──── PGA (Privée par session) ─────────────────────┐    │
│  │ Session 1 | Session 2 | ... | Session N           │    │
│  │ (tris, hash join, temp) PGA_AGGREGATE_TARGET       │    │
│  └───────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────┘</pre><div class="gcard"><h5>Buffer Cache</h5><p>Stocke les blocs de données les plus récemment utilisés. Un ratio &gt; 95% est optimal.</p></div><div class="gcard"><h5>Shared Pool</h5><p>Contient le Library Cache (plans SQL) et le Dictionary Cache (métadonnées).</p></div><div class="gcard"><h5>Redo Log Buffer</h5><p>Enregistre les modifications en mémoire avant écriture dans les Redo Logs sur disque.</p></div><div class="gcard"><h5>PGA (par session)</h5><p>Mémoire privée pour tris, jointures hash et stockage temporaire. Cible globale : PGA_AGGREGATE_TARGET.</p></div></div></section>

                    <section id="g5" class="gsec"><div class="gsec-head"><span class="gnum">5</span><h4>Meilleures Pratiques</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><ol class="gsteps"><li><strong>Utiliser MEMORY_TARGET ou SGA_TARGET</strong><span>Laissez Oracle gérer automatiquement la répartition mémoire entre les composants SGA.</span></li><li><strong>Surveiller le Buffer Cache Hit Ratio</strong><span>Objectif &gt; 95%. En dessous de 90%, augmentez SGA_TARGET.</span></li><li><strong>Dimensionner la PGA selon les sessions</strong><span>PGA_AGGREGATE_TARGET ≈ 20-30% de la mémoire système selon charge.</span></li><li><strong>Identifier les requêtes SQL consommatrices</strong><span>Utilisez V$SQL/V$SQLSTATS pour cibler le top requêtes CPU/I/O.</span></li><li><strong>Surveiller les Wait Events</strong><span>Concentrez-vous sur les wait classes non-Idle pour trouver les vrais goulots.</span></li><li><strong>Configurer IDLE_TIME pour les sessions zombies</strong><span>Déconnectez automatiquement les sessions inactives pour libérer PGA/slots.</span></li><li><strong>Générer des rapports AWR/ADDM</strong><span>Référence Oracle pour analyse périodique et détection de régressions.</span></li></ol></div></section>

                    <section id="g6" class="gsec"><div class="gsec-head"><span class="gnum">6</span><h4>Commandes SQL Essentielles</h4><span class="glevel exp">Expert</span></div><div class="gbody"><div class="sql-block"><div class="sql-title">Configuration SGA/PGA actuelle<button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL" @click="copySql"><i class="pi pi-copy"></i></button></div><pre>SHOW PARAMETER sga_target;
SHOW PARAMETER pga_aggregate_target;
SHOW PARAMETER memory_target;

SELECT component, current_size/1024/1024 AS size_mb
FROM v$sga_dynamic_components
WHERE current_size > 0
ORDER BY current_size DESC;</pre></div><div class="sql-block"><div class="sql-title">Statistiques PGA<button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL" @click="copySql"><i class="pi pi-copy"></i></button></div><pre>SELECT name, value/1024/1024 AS value_mb
FROM v$pgastat
WHERE name IN ('aggregate PGA target parameter','total PGA allocated','maximum PGA allocated','total PGA used for auto workareas');</pre></div><div class="sql-block"><div class="sql-title">Sessions actives<button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL" @click="copySql"><i class="pi pi-copy"></i></button></div><pre>SELECT sid, serial#, username, status, program, wait_class, event, seconds_in_wait, sql_id
FROM v$session
WHERE type='USER' AND status='ACTIVE' AND wait_class!='Idle'
ORDER BY last_call_et DESC;</pre></div></div></section>

                    <section id="g7" class="gsec"><div class="gsec-head"><span class="gnum">7</span><h4>Stratégies de Dimensionnement</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><p>Dimensionnez SGA/PGA selon la charge réelle, la mémoire OS disponible et les patterns applicatifs. Privilégiez la gestion automatique (SGA_TARGET/MEMORY_TARGET) puis ajustez avec les advisories (V$SGA_TARGET_ADVICE, V$PGA_TARGET_ADVICE).</p></div></section>
                    <section id="g8" class="gsec"><div class="gsec-head"><span class="gnum">8</span><h4>Scénarios d'Urgence</h4><span class="glevel exp">Expert</span></div><div class="gbody"><div class="gcard warn"><h5>ORA-04031 / Shared Pool saturé</h5><p>Identifier les requêtes non partagées, purger si nécessaire, augmenter SGA_TARGET/SHARED_POOL_SIZE.</p></div><div class="gcard warn"><h5>ORA-00018 / Limite sessions</h5><p>Auditer sessions zombies, terminer sessions inutiles, ajuster PROCESSES/SESSIONS après analyse.</p></div></div></section>
                    <section id="g9" class="gsec"><div class="gsec-head"><span class="gnum">9</span><h4>Arbre de Décision</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><p>Commencez par DB Time/AAS, puis isolez CPU vs Wait Time, identifiez wait class dominante, puis descendez au SQL/segment/session responsable.</p></div></section>
                    <section id="g10" class="gsec"><div class="gsec-head"><span class="gnum">10</span><h4>Vérifier les Données oradbmon</h4><span class="glevel beg">Débutant</span></div><div class="gbody"><p>Comparez les métriques affichées avec V$SYSSTAT, V$SYSTEM_EVENT, V$PGASTAT, V$SGA_DYNAMIC_COMPONENTS pour valider la cohérence des collectes.</p></div></section>
                    <section id="g11" class="gsec"><div class="gsec-head"><span class="gnum">11</span><h4>Checklist de Maintenance</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><ul class="gcheck"><li>Contrôler SGA/PGA/CPU/AAS hebdomadairement</li><li>Vérifier top SQL et plans régressés</li><li>Auditer sessions zombies et profils IDLE_TIME</li><li>Revoir wait events et I/O segments</li></ul></div></section>
                    <section id="g12" class="gsec"><div class="gsec-head"><span class="gnum">12</span><h4>Questions Fréquentes</h4><span class="glevel beg">Débutant</span></div><div class="gbody"><div class="gcard"><h5>Un Hit Ratio élevé garantit-il de bonnes performances ?</h5><p>Non. Il faut corréler avec DB Time, waits, latence I/O, contention et SQL coûteux.</p></div><div class="gcard"><h5>Faut-il toujours augmenter la SGA ?</h5><p>Non. Utilisez les advisories et l’analyse de cause racine avant tout redimensionnement.</p></div></div></section>
                  </div>
                </article>
              </div>
            </div>
          </section>
        </div>
      </template>
    </main>

    <Dialog v-model:visible="scoreDialogVisible" modal :closable="false" :showHeader="false" :dismissableMask="true" :blockScroll="true" class="score-dialog" :style="{ width: 'min(1024px, calc(100vw - 2rem))', maxHeight: '85vh' }" :breakpoints="{ '1024px': '95vw', '640px': 'calc(100vw - 1rem)' }">
      <div class="score-modal">
        <header class="score-modal-head"><div class="score-modal-head-left"><div class="score-modal-icon"><i class="pi pi-info-circle"></i></div><div><h2>Comprendre le Score de Santé Global</h2><p>Système de scoring Oracle professionnel</p></div></div><button type="button" class="score-close" aria-label="Fermer" @click="scoreDialogVisible = false"><i class="pi pi-times"></i></button></header>
        <div class="score-tabs" role="tablist" aria-label="Détail du score">
          <button type="button" role="tab" :aria-selected="scoreTab === 'overview'" :class="['score-tab', { active: scoreTab === 'overview' }]" @click="scoreTab = 'overview'">Vue d'ensemble</button>
          <button type="button" role="tab" :aria-selected="scoreTab === 'calculation'" :class="['score-tab', { active: scoreTab === 'calculation' }]" @click="scoreTab = 'calculation'">Calcul</button>
          <button type="button" role="tab" :aria-selected="scoreTab === 'actions'" :class="['score-tab', { active: scoreTab === 'actions' }]" @click="scoreTab = 'actions'">Actions</button>
        </div>
        <div class="score-modal-body">
          <section v-if="scoreTab === 'overview'" class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar blue"></span>Qu'est-ce que le Score de Santé Global ?</h3>
            <p class="score-text">Le Score de Santé Global évalue l'état de votre base Oracle à chaque actualisation, basé sur {{ globalHealth.valid_views_count ?? 0 }} indicateurs clés : Capacité, Sauvegardes, Performance, Alertes, Sécurité, Journalisation, Objets, Verrous, Jobs, Attentes, Fichiers et Processus — chacun pondéré selon sa criticité opérationnelle.</p>
            <div v-if="globalHealth.verdict_bounded" class="score-callout warn"><div class="callout-icon"><i class="pi pi-exclamation-triangle"></i></div><div class="callout-content"><h4>{{ verdictLabel }}</h4><p>Le nombre affiché reste la moyenne pondérée réelle. Le verdict global est borné parce que les domaines suivants exigent une action :</p><ul class="callout-list"><li v-for="(reason, index) in verdictReasons" :key="index"><span class="dot orange"></span><strong>{{ reasonName(reason) }}</strong> <span class="mini-badge crit">{{ reason.kind === 'critical' ? 'Critique' : 'Plafonné' }}</span> <span class="callout-score">({{ scorePercent(reason.score) }})</span></li></ul></div></div>
            <div v-else class="score-callout good"><div class="callout-icon good"><i class="pi pi-check-circle"></i></div><div class="callout-content"><h4>Verdict non borné</h4><p>Aucun domaine essentiel n'exige d'action immédiate : le verdict affiché correspond au score calculé.</p></div></div>
            <div class="score-scale-wrap"><p class="score-section-label">Échelle d'interprétation</p><div class="scale-rows"><div v-for="row in scoreScale" :key="row.range" class="scale-row" :class="row.tone"><i class="pi scale-icon" :class="row.icon"></i><div class="scale-main"><div class="scale-top"><span class="range">{{ row.range }}</span><span class="scale-badge" :class="row.tone">{{ row.label }}</span></div><p class="desc">{{ row.desc }}</p></div></div></div></div>
            <div class="score-keypoints"><h4>Points clés</h4><ul><li><i class="pi pi-check-circle"></i><span>Calculé à chaque actualisation depuis votre base Oracle</span></li><li><i class="pi pi-check-circle"></i><span>Pondération intelligente selon criticité</span></li><li><i class="pi pi-check-circle"></i><span>100% transparent - aucune donnée cachée</span></li><li><i class="pi pi-check-circle"></i><span>Recommandations automatiques incluses</span></li></ul></div>
          </section>
          <section v-else-if="scoreTab === 'calculation'" class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar green"></span>Comment est calculé le score ?</h3>
            <div class="formula-card"><div class="formula-kicker">Formule de calcul</div><div class="formula">Score Global = Σ(Score <span class="f-sub">domaine</span> × Poids <span class="f-sub">domaine</span>) / Σ(Poids <span class="f-sub">disponibles</span>)</div><p>Chaque vue contribue un score pondéré. Somme des (score vue × poids) / Somme des poids = score final</p><div class="example-inner"><div class="example-title"><i class="pi pi-calculator"></i><span>Exemple de calcul concret :</span></div><div class="example-lines"><template v-if="exampleRows.length"><div v-for="row in exampleRows" :key="row.name">{{ row.name }} = {{ scorePercent(row.score) }} (poids {{ row.weight }}) → {{ row.score ?? 0 }} × {{ row.weight }} = {{ row.contribution }}</div><div class="example-total">Total = ({{ exampleTotal }}) / ({{ exampleWeights }}) = Exemple partiel sur 3 domaines · dénominateur complet : {{ globalHealth.available_weight ?? '—' }}</div></template><div v-else>Données de score indisponibles.</div></div></div></div>
            <div class="score-callout good"><div class="callout-icon good"><i class="pi pi-check-circle"></i></div><div class="callout-content"><h4>Cohérence garantie à 100%</h4><p>Le score d'un domaine est EXACTEMENT la même valeur :</p><ul class="check-lines"><li><span class="check-mark">✓</span><span>Dans la vue détaillée du domaine</span></li><li><span class="check-mark">✓</span><span>Dans le score de santé global</span></li><li><span class="check-mark">✓</span><span>Dans les recommandations</span></li></ul><p class="muted-note">Aucune divergence, aucun ajustement caché. Le score que vous voyez dans la vue de détail est celui utilisé dans le calcul global.</p></div></div>
            <div class="domains-eval"><div class="domains-eval-head"><span><i class="pi pi-list-check"></i>Domaines évalués</span><span class="pill">Scores du calcul global</span></div><div class="domains-eval-list"><div v-for="d in scoreDomains" :key="d.name" class="domains-eval-row" :class="toneTintClass(d.tone)"><div class="d-main"><div class="d-top"><span class="d-name"><i class="pi" :class="d.icon"></i>{{ d.name }}</span><span class="d-weight-badge" :class="weightBadgeClass(d.weight)">{{ d.weight }} pts</span></div><div class="d-bar"><div class="d-fill" :class="scoreFillClass(d.score)" :style="{ width: barWidth(d.score) }"></div></div><div class="d-score-text">{{ scorePercent(d.score) }}</div></div></div></div><div class="domains-info-sep">Domaines informatifs (non comptabilisés)</div><div class="domains-eval-list info-list"><div v-for="d in scoreInfoDomains" :key="d.name" class="domains-eval-row tint-info"><div class="d-main"><div class="d-top"><span class="d-name"><i class="pi" :class="d.icon"></i>{{ d.name }}</span><span class="d-weight-badge w-info">{{ d.note }}</span></div><div class="d-bar"><div class="d-fill warn" :style="{ width: barWidth(d.score) }"></div></div><div class="d-score-text">{{ scorePercent(d.score) }} —</div><p class="d-info-desc"><strong>Indice de Vigilance Licence</strong> — exposition technique aux options et packs Oracle</p></div></div></div><p class="domains-calc-note">Les {{ scoreDomains.length }} domaines ci-dessus sont comptabilisés dans le score global selon leur poids respectif. Licences est un indicateur stratégique de conformité contractuelle, distinct du score de santé opérationnelle.</p><div class="live-calc-card"><div class="live-calc-title"><i class="pi pi-chart-bar"></i><span>Calcul en direct avec vos données</span></div><div class="live-calc-row"><span class="live-calc-label">Votre score actuel:</span><span class="live-calc-value">{{ scoreValue }}<template v-if="scoreValue !== '—'">%</template></span><span class="live-calc-badge">{{ scoreStatus }}</span></div></div></div>
          </section>
          <section v-else class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar purple"></span>Que faire selon votre score ?</h3>
            <div class="action-tier excellent"><div class="tier-head"><i class="pi pi-check-circle"></i><h4>Score Excellent (80-100)</h4></div><p>Votre base Oracle est en excellent état. Maintenez la surveillance.</p><ul><li><span class="tier-mark">✓</span><span>Maintenir les bonnes pratiques actuelles</span></li><li><span class="tier-mark">✓</span><span>Surveiller l'évolution des tendances</span></li><li><span class="tier-mark">✓</span><span>Planifier les optimisations futures</span></li></ul></div>
            <div class="action-tier good"><div class="tier-head"><i class="pi pi-info-circle"></i><h4>Score Bon (60-79)</h4></div><p>Bonne base, quelques améliorations possibles.</p><ul><li><span class="tier-mark">→</span><span>Identifier les domaines en attention</span></li><li><span class="tier-mark">→</span><span>Planifier des actions d'amélioration</span></li><li><span class="tier-mark">→</span><span>Surveiller les tendances à la baisse</span></li></ul></div>
            <div class="action-tier warn"><div class="tier-head"><i class="pi pi-exclamation-triangle"></i><h4>Score Attention (40-59)</h4></div><p>Des risques existent. Actions nécessaires.</p><ul><li><span class="tier-mark">!</span><span>Prioriser les domaines critiques</span></li><li><span class="tier-mark">!</span><span>Appliquer les recommandations urgentes</span></li><li><span class="tier-mark">!</span><span>Surveiller l'évolution quotidiennement</span></li></ul></div>
            <div class="action-tier crit"><div class="tier-head"><i class="pi pi-times-circle"></i><h4>Score Critique (&lt; 40)</h4></div><p>Stratégie nécessitant des améliorations immédiates.</p><ul><li><span class="tier-mark">⚠</span><span>Traiter les alertes critiques immédiatement</span></li><li><span class="tier-mark">⚠</span><span>Consulter un DBA si nécessaire</span></li><li><span class="tier-mark">⚠</span><span>Documenter les actions correctives</span></li></ul></div>
          </section>
        </div>
        <footer class="score-modal-foot"><div class="score-foot-left"><span class="source-pill">Sources Standard V$</span><span class="source-note">Aucune licence Diagnostics/Tuning Pack requise</span></div><button type="button" class="score-close-btn" @click="scoreDialogVisible = false">Fermer</button></footer>
      </div>
    </Dialog>

    <Dialog v-model:visible="perfScoreDialogVisible" modal :closable="false" :showHeader="false" :dismissableMask="true" :blockScroll="true" class="score-dialog" :style="{ width: 'min(1024px, calc(100vw - 2rem))', maxHeight: '85vh' }" :breakpoints="{ '1024px': '95vw', '640px': 'calc(100vw - 1rem)' }">
      <div class="score-modal">
        <header class="score-modal-head"><div class="score-modal-head-left"><div class="score-modal-icon"><i class="pi pi-chart-line"></i></div><div><h2>Comprendre le Score de Performance</h2><p>Système de scoring Oracle professionnel</p></div></div><button type="button" class="score-close" aria-label="Fermer" @click="perfScoreDialogVisible = false"><i class="pi pi-times"></i></button></header>
        <div class="score-modal-badge-strip"><p>{{ perfScoreDialogBadge }}</p></div>
        <div class="score-tabs" role="tablist" aria-label="Détail du score de performance">
          <button type="button" role="tab" :aria-selected="perfScoreDialogTab === 'overview'" :class="['score-tab', { active: perfScoreDialogTab === 'overview' }]" @click="perfScoreDialogTab = 'overview'"><i class="pi pi-info-circle"></i><span>Vue d'ensemble</span></button>
          <button type="button" role="tab" :aria-selected="perfScoreDialogTab === 'calculation'" :class="['score-tab', { active: perfScoreDialogTab === 'calculation' }]" @click="perfScoreDialogTab = 'calculation'"><i class="pi pi-calculator"></i><span>Calcul</span></button>
          <button type="button" role="tab" :aria-selected="perfScoreDialogTab === 'actions'" :class="['score-tab', { active: perfScoreDialogTab === 'actions' }]" @click="perfScoreDialogTab = 'actions'"><i class="pi pi-lightbulb"></i><span>Actions</span></button>
        </div>
        <div class="score-modal-body">
          <section v-if="perfScoreDialogTab === 'overview'" class="score-pane">
            <div class="perf-score-card">
              <h3 class="score-pane-title"><span class="title-bar"></span>Qu'est-ce que le Score de Performance ?</h3>
              <p class="score-text">Le Score de Performance évalue la santé de votre base Oracle en analysant 5 critères clés : réactivité, mémoire, I/O, SQL et contention. Chaque critère est mesuré via les vues dynamiques V$ officielles Oracle.</p>
              <div class="score-scale-wrap"><p class="score-section-label">Échelle d'interprétation</p><div class="scale-rows"><div v-for="row in perfScoreScale" :key="'perf-'+row.range" class="scale-row" :class="row.tone"><i class="pi scale-icon" :class="row.icon"></i><div class="scale-main"><div class="scale-top"><span class="range">{{ row.range }}</span><span class="scale-badge" :class="row.tone">{{ row.label }}</span></div><p class="desc">{{ row.desc }}</p></div></div></div></div>
              <div class="perf-score-keypoints"><h4>Points clés</h4><ul><li><i class="pi pi-check-circle"></i><span>Calculé à chaque actualisation depuis votre base Oracle</span></li><li><i class="pi pi-check-circle"></i><span>Basé sur les métriques V$ officielles Oracle</span></li><li><i class="pi pi-check-circle"></i><span>5 critères pondérés selon leur impact</span></li><li><i class="pi pi-check-circle"></i><span>Recommandations concrètes et actionnables</span></li><li class="kp-last"><i class="pi pi-check-circle"></i><span>Aucune licence supplémentaire requise (pas de Diagnostics/Tuning Pack)</span></li></ul></div>
            </div>
          </section>
          <section v-else-if="perfScoreDialogTab === 'calculation'" class="score-pane">
            <div class="perf-score-card">
              <h3 class="score-pane-title"><span class="title-bar green"></span>Comment est calculé le score ?</h3>
              <div class="score-formula-box">
                <p class="score-formula-kicker">Formule de calcul</p>
                <p class="score-formula"><strong>Score = Réactivité + Mémoire + I/O + SQL + Contention</strong></p>
                <p class="score-formula-text">Chaque critère contribue au score selon son poids. Les métriques sont collectées via les vues dynamiques V$ Oracle.</p>
                <div class="score-example-box">
                  <p class="score-example-title"><i class="pi pi-lightbulb"></i>Exemple de calcul concret :</p>
                  <div class="score-example-lines">
                    <div>Réactivité (AAS=2, CPU=4, ratio OK) → <strong class="pts">25 points</strong></div>
                    <div>Mémoire (SGA util 70%, PGA eff 98%, Buffer 99%, aucun symptôme) → <strong class="pts">25 points</strong></div>
                    <div>I/O (Wait 15%, Latence 3ms) → <strong class="pts">20 points</strong></div>
                    <div>SQL (Hard parse 5%) → <strong class="pts pts-warn">12 points</strong></div>
                    <div>Contention (Latch 99.8%) → <strong class="pts">10 points</strong></div>
                    <div class="score-example-sum">Total = 25 + 25 + 20 + 12 + 10 = <strong class="sum">92 points</strong></div>
                    <div class="score-example-final">Score final = <strong>92%</strong> (Excellent)</div>
                  </div>
                  <p class="score-example-note">Note: SGA util = utilisation mémoire, PGA eff = cache hit % (opérations sans disk spill, différent de l'allocation)</p>
                </div>
              </div>
              <div class="bareme-block">
                <h4 class="bareme-title"><i class="pi pi-calculator"></i>Barème des 5 critères</h4>
                <div class="bareme-grid">
                  <div class="bareme-card c-blue">
                    <div class="bareme-head"><i class="pi pi-wave-pulse"></i><strong>Réactivité DB</strong></div>
                    <p class="bareme-weight">Poids: <strong>25 points</strong></p>
                    <ul class="bareme-rules">
                      <li>• AAS &lt; CPU count → <strong>15</strong> pts (1-2x: 12, 2-5x: 8, &gt;5x: 3)</li>
                      <li>• DB CPU ratio ≥80% → <strong>10</strong> pts (60-80%: 8, 40-60%: 5)</li>
                    </ul>
                    <p class="bareme-src">V$SYS_TIME_MODEL, V$SYSMETRIC</p>
                  </div>
                  <div class="bareme-card c-purple">
                    <div class="bareme-head"><i class="pi pi-database"></i><strong>Efficacité Mémoire</strong></div>
                    <p class="bareme-weight">Poids: <strong>25 points</strong></p>
                    <ul class="bareme-rules">
                      <li>• SGA util. 50-85% → <strong>5</strong> pts (40-50% / 85-95%: 4, &gt;95%: 2)</li>
                      <li>• PGA efficacité ≥95% → <strong>10</strong> pts (90-95%: 8, 80-90%: 5), −1 à −4 si allocation &gt; TARGET</li>
                      <li>• Buffer Cache ≥90% → <strong>2</strong> pts (85-90%: 1)</li>
                      <li>• Symptômes ORA-04031/04036 (&lt;15 min) : aucun → <strong>8</strong> pts (04036: 3, 04031: 0)</li>
                    </ul>
                    <p class="bareme-src">V$SGASTAT, V$PGASTAT, V$DIAG_ALERT_EXT</p>
                    <div class="bareme-note"><strong>Note:</strong> SGA util = used/target (optimal 50-85%). PGA efficacité = cache hit % (sans disk spill). "Allocation" = valeur dashboard.</div>
                  </div>
                  <div class="bareme-card c-green">
                    <div class="bareme-head"><i class="pi pi-server"></i><strong>Efficacité I/O</strong></div>
                    <p class="bareme-weight">Poids: <strong>20 points</strong></p>
                    <ul class="bareme-rules">
                      <li>• Latence &lt;1ms → <strong>12</strong> pts (&lt;5ms: 10, &lt;10ms: 7, &lt;20ms: 4)</li>
                      <li>• I/O Wait modulé par latence → <strong>8</strong> pts max</li>
                    </ul>
                    <p class="bareme-src">V$SYSTEM_EVENT</p>
                  </div>
                  <div class="bareme-card c-yellow">
                    <div class="bareme-head"><i class="pi pi-bolt"></i><strong>Efficacité SQL</strong></div>
                    <p class="bareme-weight">Poids: <strong>20 points</strong></p>
                    <ul class="bareme-rules">
                      <li>• Hard parse &lt;3% → <strong>12</strong> pts (3-5%: 10, 5-10%: 6, 10-20%: 3)</li>
                      <li>• Soft parse ≥95% → <strong>8</strong> pts (90-95%: 6, 80-90%: 3)</li>
                    </ul>
                    <p class="bareme-src">V$SYSSTAT</p>
                  </div>
                  <div class="bareme-card c-red">
                    <div class="bareme-head"><i class="pi pi-users"></i><strong>Contention</strong></div>
                    <p class="bareme-weight">Poids: <strong>10 points</strong></p>
                    <ul class="bareme-rules">
                      <li>• Latch hit ≥99.5% → <strong>6</strong> pts (99-99.5%: 5, 98-99%: 3)</li>
                      <li>• Buffer busy &lt;1% → <strong>4</strong> pts (1-3%: 3, 3-5%: 2)</li>
                    </ul>
                    <p class="bareme-src">V$LATCH, V$WAITSTAT</p>
                  </div>
                </div>
              </div>
              <div class="calc-detail">
                <h4 class="calc-detail-title"><i class="pi pi-bolt"></i>Calcul détaillé de VOTRE score</h4>
                <div class="calc-cards">
                  <div class="calc-card c-green">
                    <div class="calc-card-head"><span class="calc-card-left"><i class="pi pi-wave-pulse"></i><span class="calc-card-name">Réactivité DB</span></span><span class="calc-card-score">25/25</span></div>
                    <div class="calc-card-body">
                      <div class="calc-row"><span>• AAS ratio: 0.0x</span><span class="cv">15/15</span></div>
                      <div class="calc-row"><span>• CPU ratio: 0%<span class="cnote">(non significatif à faible charge)</span></span><span class="cv">10/10</span></div>
                    </div>
                  </div>
                  <div class="calc-card c-green">
                    <div class="calc-card-head"><span class="calc-card-left"><i class="pi pi-database"></i><span class="calc-card-name">Efficacité Mémoire</span></span><span class="calc-card-score">20/25</span></div>
                    <div class="calc-card-body spaced">
                      <div class="calc-row stacked"><span class="cl"><span>• SGA util: 95.4%</span><span class="cnote">(allocation: 95.8%)</span></span><span class="cv">2/5</span></div>
                      <div class="calc-row stacked"><span class="cl"><span>• PGA efficacité: 100%</span><span class="cnote">(allocation: 2.8%)</span></span><span class="cv">10/10</span></div>
                      <div class="calc-row"><span>• Buffer Cache: 84%</span><span class="cv">0/2</span></div>
                      <div class="calc-row"><span>• Symptômes mémoire (ORA-04031/04036)</span><span class="cv">8/8</span></div>
                    </div>
                  </div>
                  <div class="calc-card c-green">
                    <div class="calc-card-head"><span class="calc-card-left"><i class="pi pi-server"></i><span class="calc-card-name">Efficacité I/O</span></span><span class="calc-card-score">20/20</span></div>
                    <div class="calc-card-body">
                      <div class="calc-row"><span>• Latence: -ms</span><span class="cv">12/12</span></div>
                      <div class="calc-row"><span>• I/O Wait: 37%</span><span class="cv">8/8</span></div>
                    </div>
                  </div>
                  <div class="calc-card c-yellow">
                    <div class="calc-card-head"><span class="calc-card-left"><i class="pi pi-bolt"></i><span class="calc-card-name">Efficacité SQL</span></span><span class="calc-card-score">12/20</span></div>
                    <div class="calc-card-body">
                      <div class="calc-row"><span>• Hard parse: 7.9%</span><span class="cv">6/12</span></div>
                      <div class="calc-row"><span>• Soft parse: 92%</span><span class="cv">6/8</span></div>
                    </div>
                  </div>
                  <div class="calc-card c-green">
                    <div class="calc-card-head"><span class="calc-card-left"><i class="pi pi-users"></i><span class="calc-card-name">Contention</span></span><span class="calc-card-score">10/10</span></div>
                    <div class="calc-card-body">
                      <div class="calc-row"><span>• Latch hit: 100.0%</span><span class="cv">6/6</span></div>
                      <div class="calc-row"><span>• Buffer busy: 0.0%</span><span class="cv">4/4</span></div>
                    </div>
                  </div>
                </div>
                <div class="calc-total">
                  <div class="calc-total-row"><span class="calc-total-label">Total</span><span class="calc-total-val">25 + 20 + 20 + 12 + 10</span></div>
                  <div class="calc-final-box">
                    <span class="calc-final-label">Score final</span>
                    <span class="calc-final-right"><span class="calc-final-val">{{ perfScore == null ? '—' : Math.round(perfScore) }}%</span><span class="calc-final-badge">{{ perfScoreStatusLabel }}</span></span>
                  </div>
                </div>
              </div>
              <p class="calc-recompute-note"><i class="pi pi-lightbulb"></i><span>Ce score est recalculé à chaque actualisation.</span></p>
            </div>
          </section>
          <section v-else class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar purple"></span>Que faire selon votre score ?</h3>
            <div class="action-tier excellent"><div class="tier-head"><i class="pi pi-check-circle"></i><h4>Score Excellent (80-100)</h4></div><p>Performance optimale ! Continuez la surveillance régulière.</p><ul><li><span class="tier-mark">✓</span><span>Maintenez la configuration actuelle</span></li><li><span class="tier-mark">✓</span><span>Surveillez les tendances hebdomadaires</span></li></ul></div>
            <div class="action-tier good"><div class="tier-head"><i class="pi pi-info-circle"></i><h4>Score Bon (60-79)</h4></div><p>Bonne base, quelques optimisations recommandées.</p><ul><li><span class="tier-mark">→</span><span>Vérifiez PGA_AGGREGATE_TARGET si PGA optimal &lt;90%</span></li><li><span class="tier-mark">→</span><span>Identifiez les requêtes sans bind variables</span></li></ul></div>
            <div class="action-tier warn"><div class="tier-head"><i class="pi pi-exclamation-triangle"></i><h4>Score Attention (40-59)</h4></div><p>Performance dégradée. Actions nécessaires.</p><ul><li><span class="tier-mark">!</span><span>Analysez V$SESSION et V$SQL pour les requêtes actives</span></li><li><span class="tier-mark">!</span><span>Vérifiez la latence stockage avec V$FILESTAT</span></li></ul></div>
            <div class="action-tier crit"><div class="tier-head"><i class="pi pi-times-circle"></i><h4>Score À Améliorer (0-39)</h4></div><p>Performance critique ! Intervention urgente requise.</p><ul><li><span class="tier-mark">⚠</span><span>Identifiez les sessions consommatrices</span></li><li><span class="tier-mark">⚠</span><span>Vérifiez AAS vs CPU count - saturation probable</span></li><li><span class="tier-mark">⚠</span><span>Analysez les wait events dominants</span></li></ul><div class="perf-score-why-critical"><i class="pi pi-exclamation-triangle"></i><h4>Pourquoi c'est critique ?</h4><p>Une performance dégradée impacte directement les utilisateurs et peut entraîner des timeouts, des transactions échouées et une dégradation de l'expérience utilisateur.</p></div></div>
          </section>
        </div>
        <footer class="score-modal-foot"><div class="score-foot-left"><span class="source-pill">Sources Standard V$</span><span class="source-note">Aucune licence Diagnostics/Tuning Pack requise</span></div><button type="button" class="score-close-btn" @click="perfScoreDialogVisible = false">Fermer</button></footer>
      </div>
    </Dialog>
  </section>
</template>

<style scoped>
.detail-layout { --perf-bg:#f9fafb; --perf-card:#fff; --perf-border:#f0f0f0; --perf-orange:#ea580c; --perf-orange-100:#ffedd5; --perf-orange-200:#fed7aa; --perf-text:#111827; --perf-muted:#6b7280; display:grid; grid-template-columns:288px minmax(0,1fr); height:100vh; min-height:0; background:var(--perf-bg); overflow:hidden; }
.detail-sidebar { background:linear-gradient(180deg,#2D2926,#161513); color:#f9fafb; display:flex; flex-direction:column; height:100vh; min-height:0; overflow:hidden; }
.sidebar-brand { display:flex; gap:.75rem; align-items:center; padding:1rem 1rem .9rem; border-bottom:1px solid rgba(255,255,255,.08); }
.brand-mark{width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,#ef4444,#f97316);position:relative;flex-shrink:0}
.brand-ring{position:absolute;inset:7px;border:3px solid rgba(255,255,255,.95);border-bottom-color:transparent;border-radius:999px;transform:rotate(-20deg)}
.brand-dot{position:absolute;width:6px;height:6px;border-radius:999px;background:#fff;top:50%;left:50%;transform:translate(-50%,-50%)}
.brand-title{font-weight:700;line-height:1.1}.brand-subtitle{font-size:.75rem;color:#9ca3af}
.nav-group-label{padding:1rem 1rem .5rem;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#9ca3af}
.domain-nav{padding:0 .75rem .75rem;display:flex;flex-direction:column;gap:.15rem;overflow-y:auto;flex:1;scrollbar-width:thin;scrollbar-color:#ea580c rgba(255,255,255,.08)}
.domain-nav::-webkit-scrollbar{width:10px}.domain-nav::-webkit-scrollbar-track{background:rgba(255,255,255,.04)}.domain-nav::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#f97316,#ea580c);border-radius:8px;border:2px solid rgba(17,24,39,.7)}
.domain-link{display:flex;align-items:center;gap:.65rem;width:100%;padding:.56rem .65rem;border:1px solid transparent;border-radius:10px;background:transparent;color:#d1d5db;font-size:.88rem;cursor:pointer;text-align:left}
.domain-link i{color:#fb923c;width:16px}.domain-link:hover:not(:disabled):not(.active){background:rgba(249,115,22,.08);color:#fff}.domain-link.active{background:linear-gradient(90deg,rgba(254,215,170,.95),rgba(254,226,226,.92));color:#c2410c;font-weight:700;box-shadow:inset 3px 0 0 #f97316;border-color:rgba(251,146,60,.35)}.domain-link.active i{color:#ea580c}.domain-link:disabled:not(.active){opacity:.58;cursor:not-allowed}
.domain-nav-foot{padding:.75rem 1rem 1rem;border-top:1px solid rgba(255,255,255,.08)}.back-link{width:100%;display:flex;align-items:center;gap:.5rem;padding:.55rem .5rem;border:0;background:transparent;color:#fdba74;cursor:pointer;border-radius:.5rem}.back-link:hover{background:rgba(249,115,22,.1);color:#fff}
.detail-main{min-width:0;min-height:0;height:100vh;overflow-y:auto;overflow-x:hidden;background:var(--perf-bg);scrollbar-gutter:stable}
.state-box{margin:1.5rem;background:#fff;border:1px solid #e5e7eb;border-radius:1rem;padding:2rem;display:flex;gap:.75rem;align-items:center;justify-content:center}.state-box.error{flex-direction:column}
.db-sticky-header{position:sticky;top:0;z-index:20;background:var(--perf-card);border-bottom:1px solid var(--perf-orange-200);box-shadow:0 1px 2px rgba(15,23,42,.05)}
.db-header-top{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:1.5rem;padding:.5rem 2rem}
.db-top-left{display:flex;align-items:center;gap:.75rem;min-width:0}.db-icon-box{width:36px;height:36px;border-radius:.75rem;background:var(--perf-orange-100);color:var(--perf-orange);display:grid;place-items:center;flex-shrink:0}
.db-ident{display:flex;align-items:center;gap:.6rem;min-width:0;flex-wrap:wrap}.db-name{margin:0;font-size:1.125rem;line-height:1.2;font-weight:700;color:var(--perf-text);letter-spacing:0}.db-dot{color:#9ca3af;font-size:1.1rem;line-height:1}
.env-badge{display:inline-flex;align-items:center;padding:.2rem .65rem;border-radius:999px;font-size:.72rem;font-weight:700;background:#ede9fe;color:#6d28d9}
.db-top-center{display:flex;justify-content:center}.score-hover-wrap{position:relative;display:inline-flex;justify-content:center}.score-block{display:flex;align-items:center;gap:.75rem}.score-block-btn{appearance:none;border:1px solid var(--perf-orange-200);background:linear-gradient(180deg,#fff7ed,#fff);padding:.5rem .8rem;border-radius:.75rem;cursor:pointer;transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}.score-block-btn:hover,.score-hover-wrap:hover .score-block-btn,.score-block-btn:focus-visible{transform:translateY(-1px);box-shadow:0 8px 20px rgba(249,115,22,.12);border-color:#fb923c}.score-block-btn:focus-visible{outline:2px solid #fb923c;outline-offset:2px}.score-value{font-size:1.5rem;font-weight:700;color:var(--perf-orange);line-height:1;min-width:56px}.score-sub{display:flex;flex-direction:column;align-items:flex-start;gap:.2rem}.score-title{font-size:.72rem;font-weight:600;color:#4b5563}.score-bar{width:96px;height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden}.score-bar-fill{width:0;height:100%;background:linear-gradient(90deg,#f97316,#ea580c);border-radius:999px}.score-chip{max-width:200px;overflow:hidden;text-overflow:ellipsis;font-size:.875rem;font-weight:500;color:#9a3412;background:#ffedd5;border:1px solid var(--perf-orange-200);padding:.18rem .5rem;border-radius:999px;white-space:nowrap}
.score-hover-card{position:absolute;top:calc(100% + 10px);left:50%;width:320px;margin-left:-160px;background:#fff;border:1px solid var(--perf-border);border-radius:.75rem;box-shadow:0 20px 40px rgba(15,23,42,.16);padding:1rem;z-index:1200;text-align:left}
.score-hover-card::before{content:"";position:absolute;top:-6px;left:50%;width:12px;height:12px;margin-left:-6px;background:#fff;border-left:1px solid var(--perf-border);border-top:1px solid var(--perf-border);transform:rotate(45deg)}
.perf-score-hover-wrap{position:relative;display:inline-flex}
.perf-hero-score-btn{appearance:none;border:0;background:transparent;padding:0;margin:0;cursor:pointer;text-align:right;color:inherit}
.perf-hero-score-btn:focus-visible{outline:2px solid #fb923c;outline-offset:4px;border-radius:.5rem}
.perf-score-hover-card{left:auto;right:0;margin-left:0;width:288px;padding:.875rem}
.perf-score-hover-card::before{left:auto;right:1.5rem;margin-left:0}
.perf-score-hover-card .hover-score{font-size:1.5rem}
.perf-score-hover-card .hover-score.good{color:#16a34a}
.perf-score-hover-card .hover-score.warn{color:#ca8a04}
.perf-score-hover-card .hover-score.crit{color:#dc2626}
.perf-score-hover-card .hover-score.neutral{color:#6b7280}
.perf-score-hover-card .hover-label{font-size:.75rem;color:#6b7280}
.perf-score-status{font-size:.75rem;font-weight:500;padding:.25rem .625rem;border-radius:999px;border:1px solid transparent}
.perf-score-status.good{color:#16a34a;background:#f0fdf4;border-color:#bbf7d0}
.perf-score-status.warn{color:#ca8a04;background:#fefce8;border-color:#fde68a}
.perf-score-status.crit{color:#dc2626;background:#fef2f2;border-color:#fecaca}
.perf-score-status.neutral{color:#6b7280;background:#f9fafb;border-color:#e5e7eb}
.perf-score-hover-desc{margin:0 0 .625rem;font-size:.75rem;color:#374151;line-height:1.625}
.perf-score-breakdown{display:flex;flex-direction:column;gap:.375rem;margin-bottom:.75rem}
.perf-score-breakdown-title{margin:0 0 .125rem;font-size:.75rem;font-weight:600;color:#4b5563;text-transform:uppercase;letter-spacing:.02em}
.perf-score-breakdown-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;font-size:.75rem;color:#374151}
.perf-score-breakdown-left{display:flex;align-items:center;gap:.375rem;min-width:0}
.perf-score-breakdown-left .pi{font-size:.875rem;width:14px;flex-shrink:0}
.perf-score-breakdown-name{color:#374151}
.perf-score-breakdown-val{font-weight:600}.perf-score-breakdown-val.good{color:#16a34a}.perf-score-breakdown-val.warn{color:#ca8a04}.perf-score-breakdown-val.crit{color:#dc2626}.perf-score-breakdown-val.neutral{color:#6b7280}
.perf-score-hover-sep{height:1px;background:#e5e7eb;margin:.625rem 0}
.perf-score-calc-btn{background:linear-gradient(90deg,#f97316,#ea580c);color:#fff;border-radius:.5rem;box-shadow:0 1px 2px rgba(0,0,0,.05)}
.perf-score-calc-btn:hover{background:linear-gradient(90deg,#ea580c,#c2410c);color:#fff}
.perf-score-calc-note{margin:.5rem 0 0;padding-top:0;border-top:0;font-size:.75rem;color:#9ca3af;text-align:center;line-height:1.4;font-style:italic}
.score-modal-badge-strip{padding:.375rem 1.5rem;background:#f9fafb;border-bottom:1px solid #f3f4f6;flex-shrink:0}
.score-modal-badge-strip p{margin:0;font-size:.75rem;color:#6b7280}
.perf-score-card{background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px -1px rgba(0,0,0,.1);padding:1.5rem 1rem 1rem}
.perf-score-keypoints{margin-top:1.5rem;padding:1rem;background:linear-gradient(to right,#fff7ed,#fef2f2);border:1px solid #fed7aa;border-radius:.5rem}
.perf-score-keypoints h4{margin:0 0 .75rem;font-size:.875rem;font-weight:600;color:#7c2d12}
.perf-score-keypoints ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.5rem;font-size:.875rem;color:#9a3412;line-height:1.5}
.perf-score-keypoints li{display:flex;align-items:flex-start;gap:.5rem}
.perf-score-keypoints li i{font-size:1rem;color:#ea580c;margin-top:.125rem;flex-shrink:0}
.perf-score-keypoints li.kp-last span{color:#15803d;font-weight:500}
.perf-score-keypoints li.kp-last i{color:#16a34a}
/* --- Perf score dialog: Calcul tab (maquette 19) --- */
.score-formula-box{padding:1rem;background:linear-gradient(to right,#eff6ff,#eef2ff);border:1px solid #bfdbfe;border-radius:.5rem;margin:0 0 1.5rem}
.score-formula-kicker{margin:0 0 .5rem;font-size:.75rem;font-weight:600;color:#1e3a8a;text-transform:uppercase;letter-spacing:.05em}
.score-formula{margin:0 0 .75rem;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:1.125rem;background:#fff;padding:.75rem;border:1px solid #93c5fd;border-radius:.25rem;text-align:center}
.score-formula-text{margin:0;font-size:.875rem;color:#1e40af;line-height:1.625}
.score-example-box{margin-top:1rem;padding:.75rem;background:#fff;border:1px solid #bfdbfe;border-radius:.375rem}
.score-example-title{display:flex;align-items:center;gap:.5rem;margin:0 0 .5rem;font-size:.75rem;font-weight:600;color:#1e3a8a}
.score-example-title i{color:#2563eb;font-size:1rem}
.score-example-lines{display:flex;flex-direction:column;gap:.25rem;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.75rem;color:#1e40af}
.score-example-lines .pts{color:#16a34a}
.score-example-lines .pts-warn{color:#ca8a04}
.score-example-sum{padding-top:.5rem;border-top:1px solid #93c5fd;margin-top:.5rem}
.score-example-sum .sum{color:#111827}
.score-example-final{font-weight:600}
.score-example-final strong{color:#16a34a}
.score-example-note{margin:.5rem 0 0;font-size:10px;color:#2563eb;font-style:italic}
.bareme-block{margin:0 0 1.5rem}
.bareme-title{display:flex;align-items:center;gap:.5rem;margin:0 0 1rem;font-size:.875rem;font-weight:600;color:#111827}
.bareme-title i{color:#ea580c;font-size:1rem}
.bareme-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}
.bareme-card{background:#fff;padding:.75rem;border-radius:.375rem;border:1px solid #e5e7eb}
.bareme-card.c-blue{border-color:#bfdbfe}.bareme-card.c-purple{border-color:#e9d5ff}.bareme-card.c-green{border-color:#bbf7d0}.bareme-card.c-yellow{border-color:#fef08a}.bareme-card.c-red{border-color:#fecaca}
.bareme-head{display:flex;align-items:center;gap:.5rem;margin-bottom:.5rem}
.bareme-head i{font-size:1rem}
.bareme-head strong{font-size:.875rem}
.bareme-card.c-blue .bareme-head i,.bareme-card.c-blue .bareme-head strong{color:#2563eb}
.bareme-card.c-purple .bareme-head i,.bareme-card.c-purple .bareme-head strong{color:#9333ea}
.bareme-card.c-green .bareme-head i,.bareme-card.c-green .bareme-head strong{color:#16a34a}
.bareme-card.c-yellow .bareme-head i,.bareme-card.c-yellow .bareme-head strong{color:#ca8a04}
.bareme-card.c-red .bareme-head i,.bareme-card.c-red .bareme-head strong{color:#dc2626}
.bareme-weight{margin:0 0 .25rem;font-size:.75rem;color:#4b5563}
.bareme-rules{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:2px;font-size:10px;color:#6b7280;line-height:1.5}
.bareme-src{margin:.25rem 0 0;font-size:10px;font-style:italic}
.bareme-card.c-blue .bareme-src{color:#2563eb}.bareme-card.c-purple .bareme-src{color:#9333ea}.bareme-card.c-green .bareme-src{color:#16a34a}.bareme-card.c-yellow .bareme-src{color:#ca8a04}.bareme-card.c-red .bareme-src{color:#dc2626}
.bareme-note{margin-top:.5rem;padding:.375rem;background:#faf5ff;border-radius:.25rem;font-size:10px;color:#7e22ce;line-height:1.5}
.bareme-card:last-child{grid-column:span 2}
@media (min-width:1024px){.bareme-card:last-child{grid-column:span 1}}
.calc-detail{padding:1rem;background:linear-gradient(to right,#f0fdf4,#ecfdf5);border:1px solid #bbf7d0;border-radius:.5rem}
.calc-detail-title{display:flex;align-items:center;gap:.5rem;margin:0 0 .75rem;font-size:.875rem;font-weight:600;color:#14532d}
.calc-detail-title i{font-size:1rem}
.calc-cards{display:flex;flex-direction:column;gap:.75rem}
.calc-card{border:1px solid #bbf7d0;border-radius:.5rem;overflow:hidden;background:#fff}
.calc-card.c-yellow{border-color:#fef08a}
.calc-card-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.5rem;background:#f0fdf4}
.calc-card.c-yellow .calc-card-head{background:#fefce8}
.calc-card-left{display:flex;align-items:center;gap:.5rem;min-width:0}
.calc-card-left i{font-size:1rem;color:#16a34a}
.calc-card.c-yellow .calc-card-left i{color:#ca8a04}
.calc-card-name{font-size:.875rem;font-weight:500;color:#111827}
.calc-card-score{font-size:.875rem;font-weight:700;color:#16a34a;white-space:nowrap}
.calc-card.c-yellow .calc-card-score{color:#ca8a04}
.calc-card-body{padding:.5rem;background:#fff;display:flex;flex-direction:column;gap:.25rem;font-size:.75rem}
.calc-card-body.spaced{gap:.375rem}
.calc-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;color:#4b5563}
.calc-row.stacked{align-items:flex-start}
.calc-row .cl{display:flex;flex-direction:column;min-width:0}
.cv{font-weight:500;color:#16a34a;white-space:nowrap}
.calc-card.c-yellow .cv{color:#ca8a04}
.cnote{font-size:10px;color:#9ca3af;margin-left:.25rem}
.calc-row.stacked .cnote{margin-left:.5rem}
.calc-total{margin-top:.75rem;padding-top:.75rem;border-top:2px solid #86efac}
.calc-total-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.75rem;font-size:.875rem;font-weight:600}
.calc-total-label{color:#374151}
.calc-total-val{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#111827}
.calc-final-box{padding:.75rem;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:.5rem;display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.calc-final-label{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;color:#374151}
.calc-final-right{display:flex;align-items:center;gap:.5rem}
.calc-final-val{font-size:1.5rem;font-weight:700;color:#16a34a;line-height:1}
.calc-final-badge{font-size:.75rem;font-weight:600;color:#16a34a;background:#f0fdf4;border:1px solid #bbf7d0;padding:.125rem .5rem;border-radius:.25rem}
.calc-recompute-note{display:flex;align-items:flex-start;gap:.5rem;margin:.75rem 0 0;font-size:.75rem;color:#4b5563;font-style:italic}
.calc-recompute-note i{color:#2563eb;font-size:1rem;margin-top:.125rem}
.perf-score-why-critical{margin-top:.75rem;padding:.75rem;background:#fee2e2;border:1px solid #fca5a5;border-radius:.5rem}
.perf-score-why-critical h4{margin:0 0 .5rem;font-size:.875rem;font-weight:600;color:#7f1d1d}
.perf-score-why-critical p{margin:0;color:#991b1b;font-size:.875rem;line-height:1.6}
.perf-score-why-critical::before{content:"";display:inline-block;width:1rem;height:1rem;background:#fecaca;border-radius:50%;margin-right:.5rem;vertical-align:middle}
.action-tier{margin-top:.75rem;padding:.75rem;border-radius:.5rem;border:1px solid transparent}
.action-tier.excellent{background:#f0fdf4;border-color:#bbf7d0}
.action-tier.good{background:#f0fdf4;border-color:#bbf7d0}
.action-tier.warn{background:#fefce8;border-color:#fde68a}
.action-tier.crit{background:#fef2f2;border-color:#fecaca}
.action-tier .tier-head{display:flex;align-items:center;gap:.5rem;margin-bottom:.35rem}
.action-tier .tier-mark{font-size:.875rem}
.action-tier h4{margin:0;font-size:.875rem;font-weight:600;color:#111827}
.action-tier.excellent h4{color:#16a34a}
.action-tier.good h4{color:#16a34a}
.action-tier.warn h4{color:#ca8a04}
.action-tier.crit h4{color:#dc2626}
.action-tier p{margin:0 0 .5rem;font-size:.825rem;color:#374151}
.action-tier ul{margin:0;padding-left:1.25rem;color:#374151;font-size:.825rem;line-height:1.7}
.action-tier li{margin-bottom:.25rem}
.action-tier .tier-mark{color:#16a34a}
.action-tier.warn .tier-mark{color:#ca8a04}
.action-tier.crit .tier-mark{color:#dc2626}
.hover-top{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.65rem}.hover-score-row{display:flex;align-items:center;gap:.45rem}.hover-score{font-size:1.5rem;font-weight:700;color:var(--perf-orange);line-height:1}.hover-score-icon{color:#f97316;font-size:1rem}.hover-label{margin:.15rem 0 0;font-size:.75rem;color:var(--perf-muted)}.hover-status{font-size:.82rem;font-weight:600;color:var(--perf-orange);background:#fff7ed;border:1px solid var(--perf-orange-200);padding:.3rem .75rem;border-radius:999px;white-space:nowrap}
.hover-desc{margin:0 0 .75rem;font-size:.875rem;color:#374151;line-height:1.5}.hover-verdict{margin:0 0 .85rem;padding:.7rem .75rem;background:#fff7ed;border:1px solid var(--perf-orange-200);border-radius:.55rem}.hover-verdict-title{margin:0 0 .3rem;font-size:.8rem;font-weight:700;color:#9a3412;line-height:1.35}.hover-verdict-text{margin:0;font-size:.77rem;color:#c2410c;line-height:1.45}
.hover-repart{display:flex;flex-direction:column;gap:.55rem}.hover-repart-title{margin:0 0 .1rem;font-size:.72rem;font-weight:700;color:var(--perf-muted);text-transform:uppercase;letter-spacing:.03em}.hover-repart-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;font-size:.875rem;color:#374151}.hover-repart-row .left{display:inline-flex;align-items:center;gap:.5rem;min-width:0}.hover-repart-row .left .muted{color:var(--perf-muted)}.hover-repart-row .val{font-weight:700}.hover-repart-row .crit,.hover-repart-row i.crit{color:#dc2626}.hover-repart-row .warn,.hover-repart-row i.warn{color:#ca8a04}.hover-repart-row .good,.hover-repart-row i.good{color:#16a34a}
.hover-sep{height:1px;background:var(--perf-border);margin:.85rem 0}.hover-calc-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.65rem .75rem;border:0;border-radius:.55rem;background:#eff6ff;color:#2563eb;font-size:.875rem;font-weight:600;cursor:pointer}.hover-calc-btn:hover{background:#dbeafe;color:#1d4ed8}.hover-foot{margin:.55rem 0 0;font-size:.72rem;color:#9ca3af;text-align:center;line-height:1.4;font-style:italic}
.db-top-right{display:flex;align-items:center;justify-content:flex-end;gap:1rem}.header-actions{display:flex;align-items:center;gap:.5rem}.update-block{display:flex;flex-direction:column;align-items:flex-end;gap:.35rem}.update-line{font-size:.75rem;color:#4b5563;display:flex;align-items:center;gap:.35rem;white-space:nowrap}.update-line i{color:#9ca3af;font-size:.8rem}.update-controls{display:flex;align-items:center;gap:.4rem}.mode-btn{display:inline-flex;align-items:center;gap:.45rem;padding:.4rem .65rem;font-size:.75rem;color:#374151;background:#fff;border:1px solid var(--perf-border);border-radius:.375rem}.mode-btn i{font-size:.7rem;color:#9ca3af}.refresh-btn{width:32px;height:32px;display:grid;place-items:center;border:1px solid var(--perf-border);background:#fff;color:#6b7280;border-radius:.375rem;cursor:pointer;transition:border-color .18s ease,color .18s ease,background-color .18s ease,transform .18s ease}.refresh-btn:hover:not(:disabled){border-color:#fdba74;color:var(--perf-orange);background:#fff7ed;transform:rotate(20deg)}.refresh-btn:active:not(:disabled){transform:rotate(45deg)}
.db-header-bottom{display:flex;align-items:center;justify-content:flex-start;gap:1.5rem;padding:.375rem 2rem;background:rgba(255,247,237,.6);border-top:1px solid #ffedd5}.meta-row{display:flex;align-items:center;gap:1.5rem;font-size:.75rem;color:#374151;flex-wrap:wrap}.meta-item{display:inline-flex;align-items:center;gap:.35rem}.meta-label{color:var(--perf-muted)}.meta-row strong{font-weight:600;color:var(--perf-text)}.meta-sep{color:#fdba74}.meta-ico{color:#9ca3af;font-size:.75rem}
.ghost-btn{display:inline-flex;align-items:center;gap:.45rem;height:32px;padding:0 .75rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.375rem;font-size:.875rem;font-weight:600}.ghost-btn.danger{color:#b91c1c;border-color:#fca5a5}.ghost-btn i{font-size:.9rem;color:currentColor}.ghost-btn:disabled{opacity:.7;cursor:not-allowed}
.detail-content{padding:1.5rem 2rem 2rem}
.panel,.content-card{background:var(--perf-card);border:1px solid var(--perf-border);border-radius:.75rem;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.perf-hero-card{overflow:hidden;border-radius:.75rem;margin-bottom:1.5rem;box-shadow:0 10px 24px rgba(15,23,42,.08)}
.perf-hero-bar{height:.5rem;transition:width .3s ease}.perf-hero-bar.tone-good{background:linear-gradient(90deg,#4ade80,#16a34a)}.perf-hero-bar.tone-warn{background:linear-gradient(90deg,#facc15,#ca8a04)}.perf-hero-bar.tone-orange{background:linear-gradient(90deg,#fb923c,#ea580c)}.perf-hero-bar.tone-crit{background:linear-gradient(90deg,#f87171,#dc2626)}.perf-hero-bar.tone-info{background:linear-gradient(90deg,#94a3b8,#64748b)}
.perf-hero-body{padding:1.5rem}
.perf-hero-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin-bottom:1.5rem}
.perf-hero-title{margin:0;display:flex;align-items:center;gap:.75rem;font-size:1.875rem;line-height:1.2;font-weight:700;color:#111827}
.perf-hero-title-icon{font-size:2rem;color:#ea580c}
.perf-hero-sub{margin:.25rem 0 0;color:#4b5563;font-size:1rem;line-height:1.4}
.perf-hero-actions{display:flex;align-items:center;gap:1rem;flex-wrap:wrap;justify-content:flex-end}
.perf-hero-score{text-align:right;cursor:default}
.perf-hero-score-label{font-size:.875rem;color:#6b7280;display:flex;align-items:center;justify-content:flex-end;gap:.25rem}
.perf-hero-score-label i{font-size:.75rem;opacity:.6}
.perf-hero-score-value{font-size:2.25rem;line-height:1;font-weight:700;margin-top:.15rem}.perf-hero-score-value.tone-good{color:#16a34a}.perf-hero-score-value.tone-warn{color:#ca8a04}.perf-hero-score-value.tone-orange{color:#ea580c}.perf-hero-score-value.tone-crit{color:#dc2626}.perf-hero-score-value.tone-info{color:#64748b}
.hero-btn{display:inline-flex;align-items:center;justify-content:center;gap:.25rem;height:2rem;padding:0 .75rem;border-radius:.375rem;border:1px solid #d1d5db;background:#fff;font-size:.875rem;font-weight:500;cursor:pointer;transition:all .15s ease}
.hero-btn:disabled{opacity:.55;cursor:not-allowed}
.hero-btn-csv{border-color:#86efac;color:#15803d}.hero-btn-csv:not(:disabled):hover{background:#f0fdf4}
.hero-btn-pdf{border-color:#fca5a5;color:#b91c1c}.hero-btn-pdf:not(:disabled):hover{background:#fef2f2}
.hero-btn-icon{width:2.25rem;padding:0;color:#6b7280}.hero-btn-icon:not(:disabled):hover{background:#f3f4f6}
.perf-kpi-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
.perf-kpi{border-radius:.5rem;border:1px solid #e2e8f0;background:linear-gradient(135deg,#f8fafc,#f1f5f9);padding:1rem 1rem 1rem;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.perf-kpi.tone-good{background:linear-gradient(135deg,#f0fdf4,#dcfce7);border-color:#bbf7d0}
.perf-kpi.tone-warn{background:linear-gradient(135deg,#fefce8,#fef3c7);border-color:#fde68a}
.perf-kpi.tone-orange{background:linear-gradient(135deg,#fff7ed,#ffedd5);border-color:#fed7aa}
.perf-kpi.tone-crit{background:linear-gradient(135deg,#fef2f2,#fee2e2);border-color:#fecaca}
.perf-kpi.tone-slate{background:linear-gradient(135deg,#f8fafc,#e2e8f0);border-color:#cbd5e1}
.perf-kpi-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.25rem}
.perf-kpi-label{margin:0;font-size:.875rem;color:#4b5563}
.perf-kpi-badge{display:inline-flex;align-items:center;padding:.125rem .375rem;border-radius:.25rem;font-size:.625rem;font-weight:600;background:rgba(255,255,255,.7);color:#475569;white-space:nowrap}
.perf-kpi-badge.tone-good{color:#15803d}.perf-kpi-badge.tone-warn{color:#a16207}.perf-kpi-badge.tone-orange{color:#c2410c}.perf-kpi-badge.tone-crit{color:#dc2626}.perf-kpi-badge.tone-slate{color:#475569}.perf-kpi-badge.tone-info{color:#64748b}
.perf-kpi-main{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem}
.perf-kpi-value{font-size:1.5rem;line-height:1.2;font-weight:700;color:#111827;margin-top:.25rem}
.perf-kpi-sub{margin:.25rem 0 0;font-size:.75rem;color:#6b7280;line-height:1.35}
.perf-kpi-tiny{margin:.125rem 0 0;font-size:.625rem;color:#9ca3af}
.perf-kpi-note{margin:.125rem 0 0;font-size:.75rem;color:#16a34a}
.perf-kpi-sessions{display:flex;flex-wrap:wrap;gap:.75rem}.dot-green{color:#16a34a}.dot-gray{color:#9ca3af}
.perf-kpi-icon{padding:.75rem;color:#64748b;flex-shrink:0}.perf-kpi-icon i{font-size:2rem}
.perf-kpi.tone-good .perf-kpi-icon{color:#22c55e}.perf-kpi.tone-warn .perf-kpi-icon{color:#ca8a04}.perf-kpi.tone-orange .perf-kpi-icon{color:#f97316}.perf-kpi.tone-crit .perf-kpi-icon{color:#ef4444}
.perf-kpi-bar{height:.25rem;background:#e5e7eb;border-radius:999px;overflow:hidden;margin-top:.75rem}
.perf-kpi-fill{height:100%;border-radius:999px;background:#94a3b8}.perf-kpi-fill.tone-good{background:#22c55e}.perf-kpi-fill.tone-warn{background:#eab308}.perf-kpi-fill.tone-orange{background:#f97316}.perf-kpi-fill.tone-crit{background:#ef4444}.perf-kpi-fill.tone-slate{background:#94a3b8}

.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid var(--perf-border);background:#f9fafb;overflow-x:auto}
.tab-btn{position:relative;flex:1 1 0;justify-content:center;appearance:none;border:0;background:transparent;padding:1rem 1.5rem;font-size:.875rem;font-weight:500;color:#4b5563;cursor:pointer;display:inline-flex;align-items:center;gap:.5rem;white-space:nowrap}
.tab-btn::after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:transparent}
.tab-btn:hover{color:var(--perf-orange);background:#fff7ed}.tab-btn.active{color:var(--perf-orange);font-weight:600;background:#fff;box-shadow:0 -1px 2px rgba(15,23,42,.04)}.tab-btn.active::after{background:#f97316}
.tab-content{padding:1.5rem}.tab-pane{animation:fadeIn .18s ease}@keyframes fadeIn{from{opacity:0;transform:translateY(2px)}to{opacity:1;transform:none}}

.two-col{display:flex;flex-direction:column;gap:1.5rem}.mt16{margin-top:1.5rem}.mt12{margin-top:.75rem}
.content-card{padding:1rem}.card-head{margin-bottom:.75rem}.card-head.borderless{margin-bottom:1rem}.card-head.row{display:flex;align-items:center;justify-content:space-between;gap:.75rem}.card-head h3{margin:0;font-size:1.125rem;color:var(--perf-text);font-weight:600;display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}.card-head p{margin:.4rem 0 0;color:var(--perf-muted);font-size:.875rem;line-height:1.45}
.small-note{font-size:.8rem;color:#6b7280}.warn-note{color:#92400e;display:inline-flex;align-items:center;gap:.4rem;margin-top:.45rem}
.health-list{display:flex;flex-direction:column;gap:.75rem}
.health-row{padding:.75rem;border:1px solid #e2e8f0;border-radius:.5rem;background:#fff}
.health-row.t-slate{background:#f8fafc;border-color:#e2e8f0}
.health-row.t-green,.health-row.t-green-bright{background:#f0fdf4;border-color:#bbf7d0}
.health-row.t-yellow{background:#fefce8;border-color:#fef08a}
.health-row.t-orange{background:#fff7ed;border-color:#fed7aa}
.health-row.t-red{background:#fef2f2;border-color:#fecaca}
.health-top{display:flex;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.25rem}
.health-label{display:flex;align-items:center;gap:.5rem;font-size:.875rem;font-weight:500;color:#374151}
.health-label i{font-size:1rem}
.health-val{font-weight:700;font-size:1.125rem;line-height:1;letter-spacing:0}
.health-row.t-slate .health-val{color:#475569}
.health-row.t-green .health-val{color:#16a34a}
.health-row.t-green-bright .health-val{color:#22c55e}
.health-row.t-yellow .health-val{color:#ca8a04}
.health-row.t-orange .health-val{color:#ea580c}
.health-row.t-red .health-val{color:#dc2626}
.health-row.t-slate .health-label i{color:#64748b}
.health-row.t-green .health-label i{color:#16a34a}
.health-row.t-green-bright .health-label i{color:#22c55e}
.health-row.t-yellow .health-label i{color:#ca8a04}
.health-row.t-orange .health-label i{color:#ea580c}
.health-row.t-red .health-label i{color:#dc2626}
.health-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-bottom:.25rem}
.health-fill{height:100%;border-radius:999px}
.health-row.t-slate .health-fill{background:#94a3b8}
.health-row.t-green .health-fill{background:#22c55e}
.health-row.t-green-bright .health-fill{background:#4ade80}
.health-row.t-yellow .health-fill{background:#eab308}
.health-row.t-orange .health-fill{background:#f97316}
.health-row.t-red .health-fill{background:#ef4444}
.health-desc{margin:0;font-size:.75rem;color:#4b5563;line-height:1.45}
.legend-row{justify-content:center}
.legend-row,.wa-legend,.dist-legend,.ratio-legend,.wait-legend{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:.75rem;padding-top:.75rem;border-top:1px solid #e2e8f0;font-size:.75rem;color:#4b5563}
.lg{display:inline-block;width:8px;height:8px;border-radius:999px;margin-right:.35rem;vertical-align:middle}.lg.good{background:#22c55e}.lg.warn{background:#eab308}.lg.watch{background:#f97316}.lg.crit{background:#ef4444}.lg.blue{background:#3b82f6}.lg.gray{background:#d1d5db}.lg.purple{background:#a855f7}
.head-ico{color:#ea580c;font-size:1.1rem}
.head-desc{font-size:.75rem !important;color:#6b7280 !important;margin-top:.25rem !important}
.content-card.with-sep>.card-head{border-bottom:1px solid #f3f4f6;padding-bottom:.5rem;margin:0 -1rem 1rem}
.metric-rows{display:flex;flex-direction:column;gap:1rem}
.idle-banner{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.5rem;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:.5rem;font-size:.875rem;font-weight:500;color:#475569}
.idle-dot{width:8px;height:8px;border-radius:999px;background:#94a3b8;flex-shrink:0}
.metric-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.75rem;border-radius:.5rem;border:1px solid;transition:background-color .15s}
.metric-row.t-slate{background:#e2e8f0;border-color:#cbd5e1}
.metric-row.t-slate .mr-value,.metric-row.t-slate .mr-icon{color:#475569}
.metric-row.t-blue{background:#dbeafe;border-color:#bfdbfe}
.metric-row.t-blue .mr-value,.metric-row.t-blue .mr-icon{color:#2563eb}
.metric-row.t-green{background:#dcfce7;border-color:#bbf7d0}
.metric-row.t-green .mr-value,.metric-row.t-green .mr-icon{color:#16a34a}
.metric-row.t-yellow{background:#fef9c3;border-color:#fef08a}
.metric-row.t-yellow .mr-value,.metric-row.t-yellow .mr-icon{color:#ca8a04}
.metric-row.t-orange{background:#ffedd5;border-color:#fed7aa}
.metric-row.t-orange .mr-value,.metric-row.t-orange .mr-icon{color:#ea580c}
.metric-row.t-red{background:#fee2e2;border-color:#fecaca}
.metric-row.t-red .mr-value,.metric-row.t-red .mr-icon{color:#dc2626}
.metric-row.t-exec{background:#eff6ff;border-color:#bfdbfe}
.metric-row.t-exec .mr-value,.metric-row.t-exec .mr-icon{color:#2563eb}
.mr-left{display:flex;align-items:center;gap:.75rem;min-width:0}
.mr-icon{font-size:1.25rem;flex-shrink:0}
.mr-label{margin:0;font-size:.875rem;font-weight:500;color:#111827}
.mr-desc{margin:.125rem 0 0;font-size:.8125rem;color:#6b7280}
.mr-suffix{margin-left:.35rem;font-weight:600;color:#4b5563}
.mr-right{display:flex;align-items:center;gap:.5rem;flex-shrink:0}
.mr-value-block{text-align:right}
.mr-value{margin:0;font-size:1.5rem;font-weight:700;line-height:1.2;letter-spacing:0}
.mr-unit{margin:.125rem 0 0;font-size:.75rem;color:#6b7280}
.m-badge{display:inline-flex;align-items:center;padding:.125rem .5rem;border-radius:.25rem;font-size:.75rem;font-weight:600;border:1px solid;white-space:nowrap}
.m-badge.t-slate{background:#f1f5f9;color:#475569;border-color:#cbd5e1}
.m-badge.t-blue{background:#dbeafe;color:#1d4ed8;border-color:#bfdbfe}
.m-badge.t-green{background:#dcfce7;color:#15803d;border-color:#bbf7d0}
.m-badge.t-yellow{background:#fef9c3;color:#a16207;border-color:#fef08a}
.m-badge.t-orange{background:#ffedd5;color:#c2410c;border-color:#fed7aa}
.m-badge.t-red{background:#fee2e2;color:#b91c1c;border-color:#fecaca}
.count-pill{display:inline-flex;align-items:center;padding:.15rem .5rem;border-radius:999px;background:#f3f4f6;color:#4b5563;font-size:.72rem;font-weight:700}.count-pill.orange{background:#fff7ed;color:#c2410c}.muted{color:#6b7280;font-size:.82rem;font-weight:500}
.hd-pill{display:inline-flex;align-items:center;padding:.15rem .5rem;border-radius:999px;background:#fff;border:1px solid #e5e7eb;color:#374151;font-size:.72rem;font-weight:700;white-space:nowrap}
.hd-pill.green{background:#f0fdf4;border-color:#bbf7d0;color:#166534}
.hd-pill.blue{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}
.hd-pill.gray{background:#fff;border-color:#e5e7eb;color:#374151}
.empty-panel{min-height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;color:#9ca3af;border:1px dashed #e2e8f0;border-radius:.5rem;background:#f8fafc}.empty-panel.small{min-height:88px}.empty-panel i{font-size:1.4rem}.empty-panel p{margin:0;font-size:.8rem}
.cons-wrap{overflow-x:auto}
.cons-table{width:100%;border-collapse:collapse;font-size:.875rem}
.cons-table thead{background:#f9fafb}
.cons-table th{padding:.5rem 1rem;text-align:left;font-weight:600;color:#374151;font-size:.8125rem;border-bottom:1px solid #e5e7eb;white-space:nowrap}
.cons-table td{padding:.75rem 1rem;border-bottom:1px solid #f3f4f6;color:#374151}
.cons-table tbody tr:last-child td{border-bottom:0}
.cons-table tbody tr:hover{background:#f9fafb}
.cons-table td.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.cons-note{display:flex;align-items:flex-start;gap:.375rem;margin:.75rem 0 0;font-size:.75rem;color:#6b7280;line-height:1.5}
.cons-note i{margin-top:.125rem;flex-shrink:0}
.reco-list{display:flex;flex-direction:column;gap:.75rem}
.reco-item{display:flex;align-items:flex-start;gap:.5rem;padding:.75rem;border-radius:.5rem;border:1px solid}
.reco-item.critical{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
.reco-item.high{background:#fff7ed;border-color:#fed7aa;color:#c2410c}
.reco-item.medium{background:#fefce8;border-color:#fef08a;color:#a16207}
.reco-item.info{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}
.reco-eye{margin-top:.125rem;flex-shrink:0;font-size:1rem}
.reco-body{flex:1;min-width:0}
.reco-title{margin:0 0 .25rem;font-size:.875rem;font-weight:500}
.reco-desc{margin:0;font-size:.8125rem;line-height:1.5}
.reco-action-row{display:flex;align-items:center;gap:1rem;margin-top:.5rem}
.reco-action-label{font-size:.75rem;font-weight:500}
.reco-action-val{font-size:.75rem}
.reco-script-btn{display:flex;align-items:center;gap:.25rem;margin-top:.75rem;appearance:none;border:0;background:transparent;padding:0;color:#ea580c;font-weight:500;font-size:.6875rem;cursor:pointer;transition:color .15s ease}
.reco-script-btn:hover{color:#c2410c}
.reco-script-chevron{transition:transform .15s ease;font-size:.625rem}
.reco-script-chevron.open{transform:rotate(180deg)}
.reco-script-panel{margin-top:.5rem;border:1px solid #fed7aa;border-radius:.5rem;overflow:hidden;background:#fff}
.reco-script-toolbar{display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.375rem .625rem;background:#fff7ed;border-bottom:1px solid #fed7aa}
.reco-script-label{font-size:.6875rem;font-weight:600;color:#c2410c}
.reco-script-copy{display:flex;align-items:center;justify-content:center;width:1.5rem;height:1.5rem;appearance:none;border:1px solid #fed7aa;border-radius:.375rem;background:#fff;color:#ea580c;font-size:.6875rem;cursor:pointer;transition:background .15s ease}
.reco-script-copy:hover{background:#ffedd5}
.reco-script-pre{margin:0;padding:.625rem .75rem;max-height:16rem;overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.6875rem;line-height:1.55;color:#1f2937;white-space:pre;text-align:left}
/* Memory */
.mem-top{display:flex;justify-content:space-between;align-items:center;font-size:.875rem;color:#4b5563;margin-bottom:.5rem}.mem-pct{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700;color:#ea580c;font-size:1rem}.mem-pct.good{color:#16a34a}
.big-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden}.big-bar div{height:100%;background:linear-gradient(90deg,#fb923c,#ea580c);border-radius:999px}.big-bar.good div{background:linear-gradient(90deg,#4ade80,#16a34a)}.big-bar.blue div{background:linear-gradient(90deg,#60a5fa,#2563eb)}
.mem-scale{display:flex;justify-content:space-between;font-size:.75rem;color:var(--perf-muted);margin-top:.5rem}
.kv-grid{display:flex;flex-direction:column;gap:.5rem;margin-top:1rem;padding-top:1rem;border-top:1px solid #e2e8f0}.kv-grid.two,.kv-grid.three,.kv-grid.four{grid-template-columns:none}.kv{display:flex;justify-content:space-between;gap:1rem;padding:.5rem 0;border-bottom:1px solid #f1f5f9;background:transparent;border-radius:0}.kv span{font-size:.875rem;color:var(--perf-muted);line-height:1.35}.kv strong{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;color:var(--perf-text)}.kv.center{text-align:left}
.sub-title{margin:1rem 0 .5rem;font-size:.875rem;color:#374151;font-weight:700}
.comp-list{display:flex;flex-direction:column;gap:.5rem}.comp-row{display:flex;justify-content:space-between;gap:1rem;align-items:center;padding:.5rem .75rem;border:1px solid #e2e8f0;border-radius:.5rem}.comp-name{font-size:.875rem;font-weight:600;color:#374151}.comp-tag{font-size:.75rem;color:var(--perf-muted);margin-top:.15rem}.comp-size{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;font-weight:700;color:var(--perf-text)}
.workarea{padding:.75rem;border:1px solid #e2e8f0;border-radius:.5rem;background:#f8fafc}.wa-pct{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;font-weight:700;color:#16a34a}.workarea p{margin:.25rem 0 .65rem;font-size:.75rem;color:var(--perf-muted)}.wa-bar{height:16px;background:#e2e8f0;border-radius:999px;overflow:hidden}.wa-opt{height:100%;background:#22c55e}
.dist-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden}.dist-used{height:100%;background:#3b82f6}

/* CPU */
.info-banner{display:flex;gap:.75rem;align-items:flex-start;padding:.75rem 1rem;border-radius:.5rem;margin-bottom:1rem;border:1px solid #e5e7eb;font-size:.875rem;line-height:1.5}.info-banner.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}.info-banner.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.info-banner i{margin-top:.1rem}.info-banner p{margin:.15rem 0 0;font-weight:500}
.cpu-gauge{height:8rem;display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px solid #cbd5e1;border-radius:.75rem;background:linear-gradient(180deg,#f8fafc,#e2e8f0);margin-bottom:1rem}.cpu-gauge-value{font-size:1.875rem;font-weight:700;color:#475569;line-height:1}.cpu-gauge-label{margin-top:.5rem;font-size:.75rem;color:var(--perf-muted)}
.cpu-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;padding-top:1rem;border-top:1px solid #e2e8f0}.cm-top{display:flex;justify-content:space-between;font-size:.875rem;color:#374151;margin-bottom:.35rem}.cm-top strong{color:var(--perf-text)}.cm-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden}.cm-bar div{height:100%;background:#3b82f6;border-radius:999px}.cm-bar.warn div{background:#f59e0b}
.advanced-card{background:linear-gradient(180deg,#fff,#f8fafc)}
.aas-card{padding:1rem;border:2px solid #cbd5e1;border-radius:.5rem;background:#f1f5f9}.aas-title{font-size:.875rem;font-weight:700;color:#374151;margin-bottom:.35rem}.aas-value{font-size:1.5rem;font-weight:700;color:#475569}.aas-value small{font-size:.75rem;color:var(--perf-muted);font-weight:600}.aas-scale{display:flex;justify-content:space-between;font-size:.75rem;color:var(--perf-muted);margin:.5rem 0 .3rem}.aas-bar{height:12px;background:#e2e8f0;border-radius:999px;overflow:hidden}.aas-fill{height:100%;background:#22c55e}
.kv-grid.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem;margin-top:.75rem;padding:0;border:0}.kv-grid.stats .kv{display:block;text-align:center;padding:.5rem;background:rgba(255,255,255,.65);border:1px solid #e2e8f0;border-radius:.5rem}.kv-grid.stats .kv span{display:block;font-size:.75rem;margin-bottom:.25rem}.kv-grid.stats .kv strong{font-size:1rem}
.dbtime-card{margin-top:.75rem;padding:.75rem;border:1px solid #e2e8f0;border-radius:.5rem;background:#f8fafc}.dbtime-head{display:flex;justify-content:space-between;font-size:.875rem;color:#334155;font-weight:700}.dbtime-card p{margin:.35rem 0 0;font-size:.75rem;color:var(--perf-muted);line-height:1.5}
.interp-block{margin-top:.75rem;padding:.75rem;border-radius:.5rem;background:rgba(255,255,255,.65)}.interp-block h4{margin:0 0 .35rem;font-size:.875rem;color:#334155}.interp{margin:0;color:#475569;font-size:.875rem;line-height:1.55}
.wait-block{margin-top:1rem;padding-top:1rem;border-top:1px solid #e2e8f0}.wait-list{display:flex;flex-direction:column;gap:.5rem}.wait-row{display:grid;grid-template-columns:96px 1fr 48px;gap:.75rem;align-items:center;font-size:.75rem}.wait-label{color:#374151;font-weight:500}.wait-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden}.wait-bar div{height:100%;border-radius:999px}.wait-val{text-align:right;color:var(--perf-muted);font-weight:600}

/* IO */
.status-pill{font-size:.75rem;font-weight:700;padding:.125rem .5rem;border-radius:999px}.status-pill.info{background:#fff7ed;color:#c2410c}
.cache-hit{display:flex;justify-content:space-between;align-items:center;font-size:.875rem;color:#4b5563;margin-bottom:.5rem}.cache-hit strong{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:1.125rem;color:#2563eb}
.cache-desc{margin:.5rem 0 0;font-size:.75rem;color:var(--perf-muted)}
.ok-note{margin-top:.75rem;padding:.75rem;border-radius:.5rem;background:#f0fdf4;color:#166534;font-size:.75rem;display:flex;gap:.5rem;align-items:flex-start;line-height:1.45}
.io-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;padding-top:1rem;border-top:1px solid #e2e8f0}.io-stat{text-align:center;padding:.75rem;background:#e2e8f0;border:1px solid #cbd5e1;border-radius:.5rem}.io-val{font-size:1.5rem;font-weight:700;color:#475569;line-height:1}.io-val.blue{color:#2563eb}.io-val.purple{color:#7c3aed}.io-val.green{color:#16a34a}.io-lbl{margin-top:.35rem;font-size:.75rem;color:var(--perf-muted)}
.ratio-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden;display:flex}.r-read{background:#3b82f6}.r-write{background:#a855f7}
.seg-list{display:flex;flex-direction:column;gap:.5rem}.seg-row{display:flex;justify-content:space-between;gap:1rem;padding:.75rem;border:1px solid #e2e8f0;border-radius:.5rem;background:#f8fafc}.seg-name{font-weight:700;color:#1f2937;font-size:.875rem}.seg-meta{font-size:.75rem;color:var(--perf-muted);margin-top:.2rem}.seg-stats{text-align:right}.seg-total{font-size:1.125rem;font-weight:700;color:var(--perf-text)}.seg-total small{font-size:.75rem;color:var(--perf-muted);font-weight:600}.seg-sub{font-size:.75rem;color:var(--perf-muted);margin-top:.2rem}
/* Help/Guide */
.guide-head{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start;padding:1rem;border:1px solid #bfdbfe;border-radius:.5rem;background:#eff6ff;margin-bottom:1rem}.guide-head h3{margin:0;font-size:1.125rem;color:#1e3a8a}.guide-head p{margin:.3rem 0 0;color:#1e40af;font-size:.875rem}
.guide-toc{background:#f8fafc;border:1px solid #e2e8f0;border-radius:.5rem;padding:1rem;margin-bottom:1rem}.toc-title{font-size:.875rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem}
.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.375rem;color:#334155;text-decoration:none;font-size:.8125rem;background:#fff;border:1px solid #e2e8f0}.toc-item:hover{border-color:#fdba74;color:#ea580c;background:#fff7ed}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center;flex-shrink:0}
.guide-sections{display:flex;flex-direction:column;gap:1rem}.gsec{border:1px solid #e2e8f0;border-radius:.5rem;overflow:hidden}.gsec-head{display:flex;align-items:center;gap:.65rem;padding:.75rem 1rem;background:#f8fafc;border-bottom:1px solid #e2e8f0}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center;flex-shrink:0}.gsec-head h4{margin:0;font-size:.9375rem;color:#1f2937;flex:1}.glevel{font-size:.6875rem;font-weight:700;padding:.2rem .55rem;border-radius:999px}.glevel.beg{background:#dcfce7;color:#166534}.glevel.int{background:#dbeafe;color:#1e40af}.glevel.exp{background:#ffedd5;color:#9a3412}
.gbody{padding:1rem}.gbody p{margin:0 0 .85rem;color:#4b5563;line-height:1.65;font-size:.88rem}.gbody p:last-child{margin-bottom:0}
.glossary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gterm{padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;background:#f9fafb}.gterm dt{font-weight:700;color:#1f2937;font-size:.84rem;margin-bottom:.2rem}.gterm dd{margin:0;color:#6b7280;font-size:.8rem;line-height:1.5}
.gcard{padding:.85rem 1rem;border:1px solid #e5e7eb;border-radius:.55rem;background:#f9fafb;margin-top:.75rem}.gcard.warn{background:#fff7ed;border-color:#fed7aa}.gcard h5{margin:0 0 .3rem;font-size:.88rem;color:#1f2937}.gcard p,.gcard li{font-size:.83rem;color:#4b5563;line-height:1.55}.gcard ul{margin:.4rem 0 0;padding-left:1.1rem}
.arch{margin:0 0 .85rem;padding:1rem;background:#111827;color:#e5e7eb;border-radius:.55rem;font-size:.72rem;line-height:1.45;overflow:auto}
.gsteps{margin:0;padding-left:1.25rem;display:flex;flex-direction:column;gap:.65rem}.gsteps li{color:#374151;font-size:.85rem;line-height:1.5}.gsteps strong{display:block;color:#1f2937}.gsteps span{color:#6b7280;font-size:.82rem}
.sql-block{margin-bottom:.85rem;border:1px solid #e2e8f0;border-radius:.5rem;overflow:hidden}.sql-block:last-child{margin-bottom:0}.sql-title{display:flex;justify-content:space-between;align-items:center;gap:.5rem;padding:.5rem .75rem;background:#f1f5f9;font-size:.8125rem;font-weight:700;color:#374151;border-bottom:1px solid #e2e8f0}.sql-copy{appearance:none;border:1px solid #cbd5e1;background:#fff;color:#475569;border-radius:.25rem;width:24px;height:24px;display:grid;place-items:center;font-size:.75rem;cursor:pointer;flex-shrink:0}.sql-copy:hover{border-color:#fdba74;color:#ea580c;background:#fff7ed}.sql-copy.copied{color:#16a34a;border-color:#86efac;background:#f0fdf4}.sql-copy.copy-error{color:#dc2626;border-color:#fca5a5;background:#fef2f2}.sql-block pre{margin:0;padding:.75rem;background:#0f172a;color:#e2e8f0;font-size:.75rem;line-height:1.55;overflow:auto}
.gcheck{margin:0;padding-left:1.2rem;color:#4b5563;font-size:.86rem;line-height:1.7}

/* Score modal (reuse same styles as Overview) */
:deep(.score-dialog .p-dialog-content){padding:0;border-radius:.75rem;overflow:hidden;background:#fff}
:deep(.score-dialog){border-radius:.75rem;box-shadow:0 24px 60px rgba(15,23,42,.22);border:1px solid #e2e8f0}
.score-modal{display:flex;flex-direction:column;max-height:85vh;background:#fff}
.score-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;padding:1rem 1.5rem;color:#fff;background:linear-gradient(to right,#f97316,#ea580c)}
.score-modal-head-left{display:flex;gap:.75rem;align-items:flex-start}.score-modal-icon{width:40px;height:40px;border-radius:.5rem;background:rgba(255,255,255,.2);display:grid;place-items:center;font-size:1.25rem;flex-shrink:0}
.score-modal-head h2{margin:0;font-size:1.125rem;line-height:1.2;font-weight:700;letter-spacing:0}.score-modal-head p{margin:.15rem 0 0;font-size:.75rem;color:#ffedd5}
.score-close{width:32px;height:32px;border:0;border-radius:.375rem;background:transparent;color:#fff;cursor:pointer;display:grid;place-items:center;font-size:1rem}.score-close:hover{background:rgba(255,255,255,.2)}
.score-tabs{display:grid;grid-template-columns:repeat(3,1fr);padding:0 1.5rem;background:#f9fafb;border-bottom:1px solid #e5e7eb;flex-shrink:0}
.score-tab{appearance:none;border:0;background:transparent;padding:.75rem;font-size:.875rem;font-weight:500;color:#6b7280;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;transition:color .18s ease,border-color .18s ease;display:flex;align-items:center;justify-content:center;gap:.5rem}.score-tab .pi{font-size:1rem}.score-tab:hover{color:#334155}.score-tab.active{color:#0f172a;font-weight:600;background:#fff;border-bottom-color:#ea580c;box-shadow:0 1px 2px 0 rgba(0,0,0,.05)}
.score-modal-body{padding:1.5rem;overflow-y:auto;background:#fff}.score-pane{animation:fadeIn .18s ease}
.score-pane-title{display:flex;align-items:center;gap:.5rem;margin:0 0 .75rem;font-size:1.125rem;color:#374151;font-weight:600}.title-bar{width:4px;height:20px;border-radius:999px;background:#f97316;flex-shrink:0}.title-bar.blue{background:#3b82f6}.title-bar.green{background:#22c55e}.title-bar.purple{background:#a855f7}
.score-text{margin:0 0 1rem;color:#374151;line-height:1.625;font-size:1rem}
.score-callout{display:flex;gap:.65rem;padding:.75rem;border-radius:.5rem;border:1px solid #fed7aa;border-left:4px solid #f97316;background:#fff7ed;margin:0 0 1rem}.score-callout.good{background:#f0fdf4;border-color:#bbf7d0;border-left-color:#22c55e}
.callout-icon{width:24px;height:24px;color:#ea580c;display:grid;place-items:center;flex-shrink:0;margin-top:.1rem;font-size:1.1rem}.callout-icon.good{color:#22c55e}.callout-content{min-width:0}
.score-callout h4{margin:0 0 .25rem;font-size:.875rem;color:#9a3412;font-weight:700}.score-callout.good h4{color:#166534}.score-callout p{margin:0;color:#9a3412;font-size:.8125rem;line-height:1.5}.score-callout.good p{color:#166534}
.callout-list,.check-lines{list-style:none;margin:.5rem 0 0;padding:0;display:flex;flex-direction:column;gap:.3rem}.callout-list li,.check-lines li{display:flex;align-items:center;gap:.5rem;font-size:.8125rem;color:#9a3412}.check-lines li{color:#15803d;align-items:flex-start}.check-mark{color:#22c55e;font-weight:700;line-height:1.3}.callout-score{color:#9a3412}.mini-badge{font-size:.6875rem;font-weight:700;padding:.1rem .4rem;border-radius:.25rem;background:transparent;color:#ea580c;border:1px solid transparent}
.score-section-label{margin:0 0 .75rem;font-size:.875rem;font-weight:600;color:#4b5563}.score-scale-wrap{margin:1.5rem 0 0}.scale-rows{display:flex;flex-direction:column;gap:.75rem}
.scale-row{display:flex;gap:.75rem;align-items:center;padding:.75rem;border-radius:.5rem;border:1px solid #dbe7df;font-size:.8125rem}.scale-icon{font-size:1.25rem;flex-shrink:0}.scale-main{min-width:0;flex:1}.scale-top{display:flex;align-items:center;gap:.5rem;margin-bottom:.25rem}.scale-row .range{font-weight:700;font-size:.875rem}.scale-badge{font-size:.75rem;font-weight:700;color:#fff;padding:.15rem .5rem;border-radius:.25rem;line-height:1.2}.scale-row .desc{margin:0;font-size:.8125rem}
.scale-row.excellent{background:#f0fdf4;border-color:#bbf7d0}.scale-row.excellent .scale-icon,.scale-row.excellent .range{color:#14532d}.scale-row.excellent .desc{color:#15803d}.scale-row.excellent .scale-badge{background:#16a34a;color:#fff}
.scale-row.good{background:#fefce8;border-color:#fef08a}.scale-row.good .scale-icon,.scale-row.good .range{color:#713f12}.scale-row.good .desc{color:#a16207}.scale-row.good .scale-badge{background:#ca8a04;color:#fff}
.scale-row.warn{background:#fff7ed;border-color:#fed7aa}.scale-row.warn .scale-icon,.scale-row.warn .range{color:#7c2d12}.scale-row.warn .desc{color:#c2410c}.scale-row.warn .scale-badge{background:#ea580c;color:#fff}
.scale-row.crit{background:#fef2f2;border-color:#fecaca}.scale-row.crit .scale-icon,.scale-row.crit .range{color:#7f1d1d}.scale-row.crit .desc{color:#b91c1c}.scale-row.crit .scale-badge{background:#dc2626;color:#fff}
.score-keypoints{background:linear-gradient(180deg,#fff7ed,#fffaf5);border:1px solid #fed7aa;border-radius:.5rem;padding:.75rem;margin:0}.score-keypoints h4{margin:0 0 .5rem;color:#9a3412;font-size:.875rem;font-weight:700}.score-keypoints ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.45rem}.score-keypoints li{display:flex;gap:.5rem;align-items:flex-start;font-size:.8125rem;color:#7c2d12;line-height:1.45}.score-keypoints i{color:#ea580c;margin-top:.15rem;font-size:.875rem}
.formula-card{border-radius:.5rem;padding:.75rem;margin:0 0 1rem;border:1px solid #bfdbfe;background:linear-gradient(180deg,#eff6ff,#f8fbff)}.formula-kicker{font-size:.75rem;font-weight:700;color:#1e40af;margin-bottom:.5rem}.formula{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;border-radius:.375rem;padding:.65rem .75rem;margin-bottom:.5rem;line-height:1.55}.f-sub{font-size:.78em}.formula-card p{font-size:.8125rem;color:#1e40af;line-height:1.5;margin:0}
.example-inner{margin-top:.85rem;background:#fff;border:1px solid #dbeafe;border-radius:.5rem;padding:.85rem 1rem}.example-title{display:flex;align-items:center;gap:.5rem;font-size:.86rem;font-weight:700;color:#1e40af;margin-bottom:.55rem}.example-lines{display:flex;flex-direction:column;gap:.35rem;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.84rem;color:#1e3a8a}.example-total{margin-top:.35rem;padding-top:.55rem;border-top:1px solid #bfdbfe;font-weight:600}.muted-note{margin-top:.75rem !important;color:#4b5563 !important;font-size:.88rem !important;line-height:1.5}
.domains-eval{margin-top:1rem}.domains-eval-head{display:flex;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.65rem;font-size:.875rem;font-weight:700;color:#374151}.domains-eval-head span:first-child{display:inline-flex;align-items:center;gap:.5rem}.domains-eval-head .pill{font-size:.75rem;font-weight:600;color:#374151;background:#fff7ed;border:1px solid #fed7aa;padding:.2rem .5rem;border-radius:.375rem;white-space:nowrap}
.domains-eval-list{display:flex;flex-direction:column;gap:.5rem}.domains-eval-row{padding:.75rem;border-radius:.5rem;border:1px solid #e2e8f0;background:#f8fafc}.domains-eval-row.tint-blue{background:#eff6ff;border-color:#dbeafe}.domains-eval-row.tint-purple{background:#faf5ff;border-color:#e9d5ff}.domains-eval-row.tint-green{background:#f0fdf4;border-color:#dcfce7}.domains-eval-row.tint-orange{background:#fff7ed;border-color:#ffedd5}.domains-eval-row.tint-red{background:#fef2f2;border-color:#fee2e2}.domains-eval-row.tint-yellow{background:#fefce8;border-color:#fef08a}.domains-eval-row.tint-violet{background:#f5f3ff;border-color:#ddd6fe}.domains-eval-row.tint-pink{background:#fdf2f8;border-color:#fbcfe8}.domains-eval-row.tint-indigo{background:#eef2ff;border-color:#c7d2fe}.domains-eval-row.tint-cyan{background:#ecfeff;border-color:#cffafe}.domains-eval-row.tint-teal{background:#f0fdfa;border-color:#ccfbf1}.domains-eval-row.tint-slate{background:#f8fafc;border-color:#e2e8f0}.domains-eval-row.tint-info{background:#f8fafc;border-color:#e5e7eb}
.d-top{display:flex;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.45rem}.d-name{display:inline-flex;align-items:center;gap:.5rem;font-weight:700;color:#374151;font-size:.875rem}.d-name i{color:#64748b;font-size:.85rem}.d-weight-badge{font-size:.6875rem;font-weight:700;padding:.15rem .45rem;border-radius:.25rem;white-space:nowrap}.d-weight-badge.w-red{background:#fee2e2;color:#dc2626}.d-weight-badge.w-orange{background:#ffedd5;color:#ea580c}.d-weight-badge.w-blue{background:#dbeafe;color:#2563eb}.d-weight-badge.w-info{background:#f3f4f6;color:#6b7280;font-weight:600}
.d-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden}.d-fill{height:100%;border-radius:999px;background:#22c55e}.d-fill.warn{background:#eab308}.d-fill.bad{background:#f97316}.d-score-text{margin-top:.35rem;font-size:.75rem;color:#4b5563}
.domains-info-sep{margin:.75rem 0 .5rem;padding-top:.75rem;border-top:1px dashed #cbd5e1;font-size:.75rem;font-weight:700;color:#6b7280}.info-list .d-bar{opacity:.9}.d-info-desc{margin:.45rem 0 0;font-size:.75rem;color:#6b7280;line-height:1.45}.d-info-desc strong{color:#4b5563}
.domains-calc-note{margin:.75rem 0 0;padding:.75rem;border-radius:.5rem;background:#f8fafc;border:1px solid #e2e8f0;font-size:.75rem;color:#475569;line-height:1.55}
.live-calc-card{margin-top:.75rem;padding:.75rem;border-radius:.5rem;background:linear-gradient(180deg,#fff7ed,#fffaf5);border:1px solid #fed7aa}.live-calc-title{display:flex;align-items:center;gap:.5rem;font-size:.8125rem;font-weight:700;color:#9a3412;margin-bottom:.5rem}.live-calc-title i{color:#ea580c}.live-calc-row{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}.live-calc-label{font-size:.8125rem;color:#7c2d12}.live-calc-value{font-size:1.125rem;font-weight:700;color:#ea580c;line-height:1}.live-calc-badge{font-size:.75rem;font-weight:700;color:#9a3412;background:#ffedd5;border:1px solid #fed7aa;padding:.2rem .5rem;border-radius:999px}
.action-tier{padding:.75rem;border-radius:.5rem;border:1px solid #e2e8f0;margin:0 0 .5rem}.tier-head{display:flex;align-items:center;gap:.5rem;margin-bottom:.25rem}.tier-head i{font-size:.9rem}.tier-head h4{margin:0;font-size:.875rem;font-weight:700}.action-tier p{margin:0 0 .5rem;font-size:.8125rem;line-height:1.5}.action-tier ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.35rem;font-size:.8125rem}.action-tier li{display:flex;align-items:flex-start;gap:.5rem}.tier-mark{width:14px;flex-shrink:0;line-height:1.4}
.action-tier.excellent{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.action-tier.excellent p,.action-tier.excellent li{color:#15803d}.action-tier.good{background:#fefce8;border-color:#fde68a;color:#854d0e}.action-tier.good p,.action-tier.good li{color:#a16207}.action-tier.warn{background:#fff7ed;border-color:#fed7aa;color:#9a3412}.action-tier.warn p,.action-tier.warn li{color:#c2410c}.action-tier.crit{background:#fef2f2;border-color:#fecaca;color:#991b1b}.action-tier.crit p,.action-tier.crit li{color:#b91c1c}
.score-modal-foot{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1rem 1.5rem;border-top:1px solid #e5e7eb;background:#f9fafb;flex-shrink:0}.score-foot-left{display:flex;align-items:center;gap:.75rem;min-width:0;flex-wrap:wrap}.source-pill{font-size:.75rem;font-weight:500;color:#15803d;background:#dcfce7;border:1px solid #bbf7d0;padding:.25rem .625rem;border-radius:999px;white-space:nowrap}.source-note{font-size:.625rem;color:#6b7280}.score-close-btn{appearance:none;border:0;background:#ea580c;color:#fff;font-weight:500;font-size:.875rem;padding:.5rem 1rem;border-radius:.375rem;cursor:pointer;flex-shrink:0}.score-close-btn:hover{background:#c2410c}

@media (max-width:1024px){.detail-layout{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}.detail-sidebar{position:static;height:auto;max-height:70vh}.detail-main{height:auto;min-height:0;overflow-y:auto}.db-header-top{grid-template-columns:1fr;justify-items:start}.db-top-center,.db-top-right{justify-content:flex-start}.update-block{align-items:flex-start}.toc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.glossary{grid-template-columns:1fr}}
@media (max-width:768px){.detail-content{padding:1rem}.db-header-top,.db-header-bottom{padding-left:1rem;padding-right:1rem}.db-top-right{flex-wrap:wrap}.perf-kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.cpu-metrics,.io-stats,.kv-grid.stats{grid-template-columns:1fr}.wait-row{grid-template-columns:88px 1fr 44px}.seg-row{flex-direction:column}.seg-stats{text-align:left}.score-hover-card{left:auto;right:0;margin-left:0;width:min(320px,calc(100vw - 2rem))}.score-hover-card::before{left:auto;right:2rem}.perf-hero-head{flex-direction:column}.perf-hero-actions{justify-content:flex-start}.perf-hero-score{text-align:left}.perf-hero-score-label{justify-content:flex-start}.perf-hero-score-btn{text-align:left}.perf-score-hover-card{right:0;left:auto}}
@media (max-width:640px){.score-modal-head{padding:.75rem 1rem}.score-modal-head h2{font-size:1rem}.score-modal-badge-strip,.score-tabs,.score-modal-body,.score-modal-foot{padding-left:.75rem;padding-right:.75rem}.source-note{display:none}.scale-row{flex-direction:column;gap:.5rem}.d-top{flex-wrap:wrap}.perf-kpi-grid,.toc-grid{grid-template-columns:1fr}.db-name{font-size:1.25rem}.tab-btn{padding:.75rem .5rem;font-size:.8125rem}.hero-btn-text{display:none}}
@media (prefers-reduced-motion:reduce){.detail-main,.domain-nav,.tab-pane,.score-pane,.score-tab,.score-block-btn,.refresh-btn{scroll-behavior:auto;transition:none;animation:none}}
</style>
