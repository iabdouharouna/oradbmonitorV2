<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import { getTarget } from '@/services/api/endpoints/targets'
import { getLatestTargetState, collectTargetMonitoring } from '@/services/api/endpoints/monitoring'
import SupervisionHelpGuide from '@/components/monitoring/SupervisionHelpGuide.vue'
import { useUiState } from '@/composables/useUiState'
import type { LatestTargetState, TargetSummary } from '@/types/api'
import { supervisionNavItems as navItems } from '@/composables/useSupervisionDetail'
import { refreshMode } from '@/composables/useRefreshMode'
import RefreshControls from '@/components/monitoring/RefreshControls.vue'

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
  { id: 'overview', label: "Vue d'ensemble", icon: 'pi-chart-pie' },
  { id: 'memory', label: 'Mémoire', icon: 'pi-database' },
  { id: 'cpu', label: 'CPU', icon: 'pi-microchip' },
  { id: 'io', label: 'I/O & Cache', icon: 'pi-server' },
  { id: 'help', label: 'Aide', icon: 'pi-book' }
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
const topSql = computed(() => (perf.value?.cpu.top_sql ?? []).slice(0, 5))

// Top SQL rows: tone and label by CPU seconds per execution (Deynao bands).
function sqlPerExec(row: { executions?: number | null; cpu_seconds?: number | null }): number {
  const executions = asNumber(row.executions) ?? 0
  const cpuSeconds = asNumber(row.cpu_seconds) ?? 0
  return executions > 0 ? cpuSeconds / executions : 0
}
function sqlTone(perExec: number): string {
  if (perExec >= 1) return 'crit'
  if (perExec >= 0.1) return 'orange'
  if (perExec >= 0.01) return 'warn'
  return 'good'
}
function perExecLabel(perExec: number): string {
  if (perExec < 0.001) return '<1ms'
  if (perExec < 1) return `${Math.round(perExec * 1000)}ms`
  return `${perExec.toFixed(1)}s`
}
function isPlsql(sqlText: string | null | undefined): boolean {
  return /^\s*(declare|begin)\b/i.test(sqlText ?? '')
}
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

// --- I/O & Cache tab views (Deynao parity) ---
const CACHE_BADGES: Record<string, string> = {
  slate: 'Non significatif',
  green: 'Excellent',
  'green-bright': 'Optimal',
  yellow: 'À surveiller',
  orange: 'Attention',
  red: 'Critique'
}
const cacheToneCtx = computed(() => {
  const env = String(target.value?.environment ?? '').toLowerCase()
  const memoryCat = asRecord(perf.value?.health_indicators.performance_breakdown.memory)
  return {
    isProd: env === 'production' || env === 'prod',
    isWorkload: !loadState.value.isDbIdle,
    aas: Math.max(perfMetrics.value?.avg_active_sessions ?? 0, advanced.value?.aas ?? 0),
    sgaUsed: asNumber(sga.value?.used_pct),
    ora4031: asNumber(memoryCat.recent_ora_04031_count) ?? 0
  }
})
function cacheView(hit: number | null): { tone: string; label: string } {
  if (hit == null) return { tone: 'slate', label: 'Indisponible' }
  const tone = cacheIoTone(hit, cacheToneCtx.value)
  return { tone, label: CACHE_BADGES[tone] ?? 'Non significatif' }
}
// vt map: hit value text color by tone.
function cacheValueColor(tone: string): string {
  return {
    slate: '#475569', green: '#16a34a', 'green-bright': '#22c55e',
    yellow: '#ca8a04', orange: '#ea580c', red: '#dc2626'
  }[tone] ?? '#475569'
}
// Fe map: hit bar fill by tone.
function cacheBarColor(tone: string): string {
  return {
    slate: '#94a3b8', green: '#22c55e', 'green-bright': '#4ade80',
    yellow: '#eab308', orange: '#f97316', red: '#ef4444'
  }[tone] ?? '#94a3b8'
}
// Reads-avoided row color (hit bands, no env gate in Deynao).
function avoidedTone(hit: number | null): string {
  if (hit == null) return 'slate'
  return hit >= 90 ? 'green' : hit >= 85 ? 'yellow' : hit >= 80 ? 'orange' : 'red'
}
const bufferInterp = computed(() => {
  const hit = bufferCache.value?.hit_ratio ?? null
  if (hit == null) return { text: 'Aucune donnée de cache disponible.', tone: 'slate', note: '' }
  const base = hit >= 95
    ? 'Cache très performant. La quasi-totalité des lectures est satisfaite depuis la mémoire.'
    : hit >= 90
      ? 'Cache performant. La majorité des lectures est satisfaite depuis la mémoire.'
      : hit >= 85
        ? 'Cache à surveiller. Quelques lectures physiques supplémentaires détectées.'
        : hit >= 80
          ? 'Cache en attention. Un nombre significatif de lectures physiques impacte les performances.'
          : 'Cache insuffisant. Trop de lectures physiques. Envisagez d\'augmenter la SGA.'
  const tone = hit >= 90 ? 'green' : hit >= 85 ? 'yellow' : hit >= 80 ? 'orange' : 'red'
  const note = hit < 90
    ? 'Un ratio plus bas peut être normal en batch/reporting (full scans, direct path). Prioritaire si les waits I/O et DB Time augmentent.'
    : ''
  return { text: base, tone, note }
})
const libraryInterp = computed(() => {
  const hit = libraryCache.value?.hit_ratio ?? null
  const reloadPct = libraryReloadPct.value
  if (hit == null) return { text: 'Aucune donnée de library cache disponible.', tone: 'slate', note: '', noteTone: 'gray' }
  const base = hit >= 95
    ? 'Library Cache très performant. La quasi-totalité des requêtes SQL est réutilisée sans recompilation.'
    : hit >= 90
      ? 'Library Cache performant. Les requêtes SQL sont efficacement réutilisées.'
      : hit >= 80
        ? 'Library Cache à surveiller. Des recompilations fréquentes peuvent impacter les performances.'
        : 'Library Cache insuffisant. Trop de recompilations SQL. Vérifiez les requêtes non paramétrées et le dimensionnement de la Shared Pool.'
  const tone = hit >= 90 ? 'green' : hit >= 80 ? 'orange' : 'red'
  let note = ''
  let noteTone = 'gray'
  if (hit < 90 && reloadPct != null && reloadPct < 1) {
    note = "Ratio bas avec peu de reloads : typique d'une faible activité SQL. Le ratio se stabilise avec la charge."
    noteTone = 'blue'
  } else if (hit < 90) {
    note = 'Vérifiez les hard parses (SQL dynamique, curseurs non partagés). Prioritaire si la latence SQL augmente.'
    noteTone = 'gray'
  }
  return { text: base, tone, note, noteTone }
})
const ioActivity = computed(() => {
  const reads = asNumber(ioStats.value?.physical_reads) ?? 0
  const writes = asNumber(ioStats.value?.physical_writes) ?? 0
  const logical = asNumber(ioStats.value?.logical_reads) ?? 0
  const total = reads + writes
  return {
    reads,
    writes,
    logical,
    readPct: total > 0 ? (reads / total) * 100 : 50,
    writePct: total > 0 ? (writes / total) * 100 : 50,
    hasData: total > 0 || logical > 0
  }
})
const reloadsAttention = computed(() => {
  const reloads = asNumber(libraryCache.value?.reloads) ?? 0
  const pctValue = libraryReloadPct.value
  return reloads > 0 && pctValue != null && pctValue > 1
})
// Segment bars are scaled against the largest segment (min 5% width).
function segWidth(
  seg: { total: number | null; reads: number; writes: number },
  kind: 'reads' | 'writes'
): string {
  const total = seg.total ?? 0
  const top = topSegments.value[0]?.total ?? 0
  const scale = Math.max(5, top > 0 ? (total / top) * 100 : 5)
  const share = total > 0 ? (kind === 'reads' ? seg.reads : seg.writes) / total : 0
  return `${share * scale}%`
}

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
    rows.push({ key: 'memory', label: 'Mémoire', icon: 'pi-database', value, tone, desc: healthDesc(tone, isProd, 'memory') })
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

// "Recommandations mémoire" card (Deynao memory tab): memory-category recos
// when they fire; otherwise the no-action box while SGA is elevated.
const memoryRecommendations = computed(() =>
  sortedRecommendations.value.filter((rec) => rec.category === 'memory')
)
const otherRecommendationsCount = computed(() =>
  recommendations.value.length - memoryRecommendations.value.length
)
const sgaElevated = computed(() =>
  ['warning', 'critical'].includes(String(sga.value?.alert_level ?? ''))
)
const showMemoryRecoCard = computed(() =>
  memoryRecommendations.value.length > 0 || sgaElevated.value
)
const memRecoFootnote = computed(() => {
  const count = otherRecommendationsCount.value
  const tail = ' — voir la section « Recommandations Performance » dans l\'onglet Vue d\'ensemble, ou l\'onglet Recommandations pour la vue transverse.'
  if (count <= 0) return 'Pour une vue d\'ensemble de toutes les recommandations Oracle sur cette base, consultez l\'onglet Recommandations.'
  if (count === 1) return `1 autre recommandation Performance est disponible${tail}`
  return `${count} autres recommandations Performance sont disponibles${tail}`
})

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
  size: asString(c.size_formatted) ?? '—',
  resizeable: c.resizeable !== false
})))

const waitColors = ['#3b82f6', '#94a3b8', '#a855f7', '#f59e0b', '#ef4444', '#10b981', '#0ea5e9', '#f472b6']
const waitRows = computed(() => asRows(waitClasses.value?.breakdown).map((row, index) => ({
  label: asString(row.class) ?? 'Autre',
  pct: asNumber(row.pct),
  color: waitColors[index % waitColors.length]
})))

// --- CPU tab views (Deynao parity) ---
const cpuIdle = computed(() => cpuUsage.value?.no_db_time === true)

const hostGauge = computed(() => {
  const value = cpuUsage.value?.host_cpu_pct ?? null
  const tone = cpuIdle.value || value == null
    ? 'slate'
    : value >= 90 ? 'crit'
    : value >= 80 ? 'orange'
    : value >= 70 ? 'warn'
    : 'good'
  return { value, tone, percent: Math.min(Math.max(value ?? 0, 0), 100) }
})

function cpuTileTone(value: number | null): string {
  if (cpuIdle.value || value == null) return 'slate'
  return value >= 80 ? 'crit' : value >= 60 ? 'orange' : value >= 40 ? 'warn' : 'good'
}

// AAS box: tone + badge + bar width (idle forces slate and an empty bar).
const aasBox = computed(() => {
  const { isDbIdle, isNetworkWaiting, loadProfile } = loadState.value
  const ratio = advanced.value?.aas_ratio ?? 0
  const available = advanced.value?.data_available === true
  let tone = 'green'
  let badge = 'Efficace'
  if (!available) { tone = 'slate'; badge = 'Indisponible' }
  else if (isDbIdle) { tone = 'slate'; badge = 'Base inactive' }
  else if (isNetworkWaiting) { tone = 'blue'; badge = 'Attente réseau' }
  else if (ratio < 1) { tone = 'green'; badge = 'Efficace' }
  else if (ratio < 2) { tone = 'yellow'; badge = 'Modéré' }
  else if (ratio < 5 || loadProfile === 'wait_bound') { tone = 'orange'; badge = 'Contention' }
  else { tone = 'red'; badge = 'Critique' }
  if (available && !isDbIdle && !isNetworkWaiting && ratio >= 5 && loadProfile === 'wait_bound') {
    badge = 'Charge d\'attente'
  }
  return {
    tone,
    badge,
    barWidth: isDbIdle || !available ? 0 : Math.min((ratio / 2) * 100, 100),
    ratio,
    aas: advanced.value?.aas ?? 0,
    cpuCount: advanced.value?.cpu_count ?? 0
  }
})

// Interpretation box (bundle order: idle → network → ratio bands → profile).
const cpuInterpretation = computed(() => {
  const { isDbIdle, isNetworkWaiting, loadProfile } = loadState.value
  const ratio = advanced.value?.aas_ratio ?? 0
  const topWait = waitRows.value[0] ?? null
  if (isDbIdle) {
    return {
      tone: 'slate',
      text: 'La base de données est actuellement peu sollicitée. Les métriques CPU reflètent une activité minimale, ce qui est normal en dehors des heures de pointe.'
    }
  }
  if (isNetworkWaiting) {
    return {
      tone: 'blue',
      text: "Sessions en attente réseau (SQL*Net). Les sessions sont actives mais attendent le client, pas la base. Ce n'est pas une contention Oracle - le serveur est disponible."
    }
  }
  if (ratio < 0.5) {
    return {
      tone: 'green',
      text: "Excellente capacité CPU disponible. La base traite les requêtes instantanément sans file d'attente."
    }
  }
  if (ratio < 1) {
    return {
      tone: 'green',
      text: 'Bonne utilisation des ressources CPU. Capacité suffisante pour absorber des pics de charge.'
    }
  }
  if (ratio < 2) {
    return {
      tone: 'yellow',
      text: 'Charge modérée. Les requêtes peuvent parfois attendre un CPU disponible. Surveillez lors des pics.'
    }
  }
  if (loadProfile === 'wait_bound') {
    const text = topWait
      ? `La base traite une charge dominée par l'attente ${topWait.label} (${Math.round(topWait.pct ?? 0)} %). Profil typique des traitements par lots (batch) et des accès disque. Vérifiez les traitements en cours et consultez l'onglet Attentes.`
      : "La base traite une charge dominée par les attentes. Profil typique des traitements par lots (batch) et des accès disque. Vérifiez les traitements en cours et consultez l'onglet Attentes."
    return { tone: 'orange', text }
  }
  if (loadProfile === 'cpu_bound' && ratio >= 5) {
    return {
      tone: 'red',
      text: "Saturation CPU critique ! Les requêtes s'accumulent. Action immédiate requise : identifier les SQL gourmands."
    }
  }
  if (loadProfile === 'cpu_bound') {
    return {
      tone: 'orange',
      text: "Contention CPU détectée. Les requêtes attendent régulièrement. Envisagez d'optimiser les SQL ou d'ajouter des ressources."
    }
  }
  return {
    tone: 'orange',
    text: 'Charge soutenue (CPU et attentes). Surveillez l\'évolution ; consultez le Top SQL et l\'onglet Attentes.'
  }
})

const topSegments = computed(() => asRows(perf.value?.io.top_segments).map((segment) => ({
  name: asString(segment.object_name) ?? '—',
  meta: [asString(segment.owner), asString(segment.object_type), asString(segment.tablespace)]
    .filter(Boolean).length >= 2
    ? `${asString(segment.owner) ?? ''}.${asString(segment.object_type) ?? ''} (${asString(segment.tablespace) ?? '—'})`
    : '—',
  total: asNumber(segment.total_io),
  reads: asNumber(segment.reads) ?? 0,
  writes: asNumber(segment.writes) ?? 0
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

// Workarea shares + Deynao banner (all_optimal / spill_warning / critical_multipass).
const workareaStats = computed(() => {
  const w = pga.value?.workarea
  if (!w) return null
  const optimal = w.optimal_count ?? 0
  const onepass = w.onepass_count ?? 0
  const multipass = w.multipass_count ?? 0
  const total = optimal + onepass + multipass
  if (total <= 0) return null
  const share = (n: number) => Math.round((n / total) * 1000) / 10
  const banner = multipass > 0
    ? { tone: 'crit', text: 'CRITIQUE: Opérations multi-pass' }
    : onepass > 0
      ? { tone: 'warn', text: 'Spill détecté - Performance légèrement réduite' }
      : { tone: 'good', text: 'Toutes les opérations en mémoire' }
  return {
    optimal,
    onepass,
    multipass,
    optimalPct: share(optimal),
    onepassPct: share(onepass),
    multipassPct: share(multipass),
    optimalShare: share(optimal),
    onepassShare: share(onepass),
    multipassShare: share(multipass),
    banner
  }
})

// PGA allocation donut: Alloué vs Libre (= target − allocated, la marge).
const distSlices = computed(() => {
  const allocated = asNumber(pga.value?.allocated_mb)
  const target = asNumber(pga.value?.target_mb)
  if (allocated == null || target == null || target <= 0) return null
  const frac = Math.min(Math.max(allocated / target, 0), 0.9999)
  return { allocatedDeg: frac * 360 }
})

function piePath(startDeg: number, endDeg: number, r = 48, cx = 60, cy = 60): string {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180
  const x1 = cx + r * Math.cos(rad(startDeg))
  const y1 = cy + r * Math.sin(rad(startDeg))
  const x2 = cx + r * Math.cos(rad(endDeg))
  const y2 = cy + r * Math.sin(rad(endDeg))
  const large = endDeg - startDeg > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`
}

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
              <div class="db-ident"><h1 class="db-name">{{ target.name }}</h1><span class="db-dot">•</span><span class="env-badge">{{ envLabel }}</span><template v-if="refreshMode !== 'manual'"><span class="db-dot">•</span><span class="live-pill"><span class="live-dot" aria-hidden="true"></span>En direct</span></template><template v-if="refreshing"><span class="db-dot">•</span><span class="refresh-pill"><i class="pi pi-spin pi-spinner" aria-hidden="true"></i>Mise à jour...</span></template></div>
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
              <RefreshControls :last-check="lastCheck" :refreshing="refreshing" @refresh="refresh" />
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
                    <button type="button" class="perf-hero-score-btn" aria-haspopup="dialog" :aria-expanded="perfScoreDialogVisible" aria-label="Voir le détail du score de performance" @focus="perfScoreHover = true" @click="perfScoreHover = false; perfScoreDialogTab = 'overview'; perfScoreDialogVisible = true">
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
                <i class="pi tab-ico" :class="tab.icon" aria-hidden="true"></i><span>{{ tab.label }}</span>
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
                          <button v-if="rec.sql_script" type="button" class="reco-script-btn" :aria-expanded="openScriptTitle === (rec.title ?? '')" @click="toggleScript(rec.title ?? '')"><i class="pi pi-code" aria-hidden="true"></i><span>{{ openScriptTitle === (rec.title ?? '') ? 'Masquer le script' : 'Voir le script SQL' }}</span><i class="pi pi-chevron-down reco-script-chevron" :class="{ open: openScriptTitle === (rec.title ?? '') }" aria-hidden="true"></i></button>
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
                  <article class="content-card with-sep">
                    <div class="card-head"><h3><i class="pi pi-database card-ico-blue" aria-hidden="true"></i>System Global Area (SGA)</h3></div>
                    <div class="mem-top"><span>Utilisation</span><span class="mem-pct" :class="sgaKpiTone">{{ pct(sga?.used_pct ?? null) }}</span></div>
                    <div class="mem-bar"><div :class="sgaKpiTone" :style="{ width: barWidth(sga?.used_pct ?? null) }"></div></div>
                    <div class="mem-scale"><span>{{ sizeText(sga?.used_formatted) }}</span><span>{{ sizeText(sga?.total_formatted) }}</span></div>
                    <div class="mem-kv">
                      <div class="mem-kv-row"><span>Cible configurée</span><strong>{{ sizeText(sga?.effective_target_formatted) }}</strong></div>
                      <div class="mem-kv-row"><span>Taille maximale</span><strong>{{ sizeText(sga?.max_formatted) }}</strong></div>
                      <div class="mem-kv-row"><span>Libre</span><strong>{{ sizeText(sga?.free_formatted) }}</strong></div>
                    </div>
                    <div class="mem-block">
                      <p class="mem-block-title">Composants principaux</p>
                      <div v-if="sgaComponents.length" class="sga-comp-list">
                        <div v-for="(c, i) in sgaComponents" :key="c.name" class="sga-comp-row">
                          <div class="sga-comp-left">
                            <i class="sga-comp-dot" :class="`d${i % 4}`" aria-hidden="true"></i>
                            <span class="sga-comp-name">{{ c.name }}</span>
                            <span v-if="c.resizeable" class="sga-comp-badge">Redimensionnable</span>
                          </div>
                          <span class="sga-comp-size">{{ c.size }}</span>
                        </div>
                      </div>
                      <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Composants SGA non collectés</p></div>
                    </div>
                  </article>

                  <article class="content-card with-sep">
                    <div class="card-head"><h3><i class="pi pi-database card-ico-blue" aria-hidden="true"></i>Utilisation PGA</h3></div>
                    <div class="mem-top"><span>Utilisation</span><span class="mem-pct" :class="pgaKpiTone">{{ pct(pga?.used_pct ?? null) }}</span></div>
                    <div class="mem-bar pga"><div :class="pgaKpiTone" :style="{ width: barWidth(pga?.used_pct ?? null) }"></div></div>
                    <div class="mem-caption">{{ sizeText(pga?.allocated_formatted) }} / {{ sizeText(pga?.target_formatted) }} (Marge: {{ pgaMarginText }})</div>
                    <div class="mem-kv">
                      <div class="mem-kv-row"><span>Cible (PGA_AGGREGATE_TARGET)</span><strong class="v-blue">{{ sizeText(pga?.target_formatted) }}</strong></div>
                      <div class="mem-kv-row"><span>Alloué (Total PGA allocated)</span><strong>{{ sizeText(pga?.allocated_formatted) }}</strong></div>
                      <div class="mem-kv-row"><span>En cours (Total PGA inuse)</span><strong>{{ sizeText(pga?.in_use_formatted) }}</strong></div>
                      <div class="mem-kv-row"><span>Limite (PGA_AGGREGATE_LIMIT)</span><strong class="v-red">{{ sizeText(pga?.limit_formatted) }}</strong></div>
                      <div class="mem-kv-row"><span>Maximum historique <span class="v-sub">(depuis démarrage)</span></span><strong class="v-gray">{{ sizeText(pga?.max_allocated_formatted) }}</strong></div>
                      <div class="mem-kv-row"><span>Mémoire libérable</span><strong class="v-green">{{ sizeText(pga?.freeable_formatted) }}</strong></div>
                    </div>
                    <div class="mem-block">
                      <div class="mem-block-head">
                        <p class="mem-block-title">Statistiques Workarea</p>
                        <button type="button" class="mem-info-btn" title="Objectif: >95% Optimal" aria-label="Objectif des statistiques workarea"><i class="pi pi-info-circle" aria-hidden="true"></i></button>
                      </div>
                      <div v-if="workareaStats" class="workarea">
                        <div class="wa-bar">
                          <div class="wa-seg good" :style="{ width: `${workareaStats.optimalShare}%` }"></div>
                          <div class="wa-seg warn" :style="{ width: `${workareaStats.onepassShare}%` }"></div>
                          <div class="wa-seg crit" :style="{ width: `${workareaStats.multipassShare}%` }"></div>
                        </div>
                        <div class="wa-legend-dyn">
                          <span v-if="workareaStats.optimal > 0" class="wa-leg"><i class="lg good"></i><b class="t-good">{{ workareaStats.optimalPct }}%</b><span>Optimal</span></span>
                          <span v-if="workareaStats.onepass > 0" class="wa-leg"><i class="lg warn"></i><b class="t-warn">{{ workareaStats.onepassPct }}%</b><span>One-pass</span></span>
                          <span v-if="workareaStats.multipass > 0" class="wa-leg"><i class="lg crit"></i><b class="t-crit">{{ workareaStats.multipassPct }}%</b><span>Multi-pass</span></span>
                        </div>
                        <div class="wa-banner" :class="workareaStats.banner.tone">{{ workareaStats.banner.text }}</div>
                      </div>
                      <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Statistiques indisponibles</p></div>
                    </div>
                    <div class="mem-block">
                      <p class="mem-block-title">Distribution mémoire</p>
                      <div v-if="distSlices" class="dist-donut">
                        <svg viewBox="0 0 120 120" role="img" aria-label="Distribution mémoire PGA">
                          <circle cx="60" cy="60" r="48" fill="#E5E7EB" stroke="#fff" stroke-width="2"></circle>
                          <path :d="piePath(0, distSlices.allocatedDeg)" fill="#22c55e" stroke="#fff" stroke-width="2"></path>
                        </svg>
                        <div class="dist-labels">
                          <span class="dist-label"><i class="lg good"></i>Alloué: {{ sizeText(pga?.allocated_formatted) }}</span>
                          <span class="dist-label"><i class="lg gray"></i>Libre: {{ pgaMarginText }}</span>
                        </div>
                      </div>
                      <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Distribution indisponible</p></div>
                    </div>
                  </article>

                  <article v-if="showMemoryRecoCard" class="content-card with-sep">
                    <div class="card-head"><h3><i class="pi pi-lightbulb head-ico-yellow" aria-hidden="true"></i>Recommandations mémoire</h3></div>
                    <template v-if="memoryRecommendations.length">
                      <div v-if="loadState.isDbIdle" class="mem-idle-note">
                        <i class="pi pi-info-circle" aria-hidden="true"></i>
                        <p>Base peu sollicitée : ces recommandations sont basées sur des métriques cumulées et peuvent ne pas refléter la charge actuelle.</p>
                      </div>
                      <div class="reco-list">
                        <div v-for="(rec, index) in memoryRecommendations" :key="`mem-${rec.category}-${index}`" class="reco-item" :class="severityKey(rec)">
                          <i class="pi pi-eye reco-eye" aria-hidden="true"></i>
                          <div class="reco-body">
                            <p class="reco-title">{{ rec.title ?? rec.category }}</p>
                            <p class="reco-desc">{{ rec.description ?? '—' }}</p>
                            <div class="reco-action-row"><span class="reco-action-label">Action recommandée:</span><span class="reco-action-val">{{ rec.action ?? '—' }}</span></div>
                            <button v-if="rec.sql_script" type="button" class="reco-script-btn" :aria-expanded="openScriptTitle === (rec.title ?? '')" @click="toggleScript(rec.title ?? '')"><i class="pi pi-code" aria-hidden="true"></i><span>{{ openScriptTitle === (rec.title ?? '') ? 'Masquer le script' : 'Voir le script SQL' }}</span><i class="pi pi-chevron-down reco-script-chevron" :class="{ open: openScriptTitle === (rec.title ?? '') }" aria-hidden="true"></i></button>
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
                    </template>
                    <div v-else class="mem-no-action">
                      <i class="pi pi-info-circle" aria-hidden="true"></i>
                      <div class="mem-no-action-body">
                        <p class="mem-no-action-title">Aucune action mémoire recommandée actuellement</p>
                        <p class="mem-no-action-desc">L'utilisation SGA est élevée, ce qui correspond à un comportement attendu : Oracle remplit progressivement le cache mémoire pour optimiser les lectures. Aucune erreur de saturation (ORA-04031, ORA-04036) ni signal de pression sur le shared pool (hard parse élevé, reloads) n'est détecté actuellement. Une intervention sur la SGA ne devient pertinente qu'à l'apparition de ces symptômes.</p>
                        <p class="mem-no-action-foot">{{ memRecoFootnote }}</p>
                      </div>
                    </div>
                  </article>
                </div>
              </div>

              <!-- CPU -->
              <div v-else-if="activeTab === 'cpu'" class="tab-pane">
                <div v-if="cpuIdle" class="info-banner idle"><i class="pi pi-info-circle"></i><div><strong>Base inactive - métriques non significatives</strong><p>Transactions &lt; 2/s : les métriques CPU sont indicatives uniquement.</p></div></div>
                <div class="two-col">
                  <article class="content-card with-sep">
                    <div class="card-head"><h3><i class="pi pi-microchip card-ico-orange" aria-hidden="true"></i>Métriques CPU</h3></div>
                    <template v-if="cpuUsage?.data_available">
                      <div class="cpu-gauge2">
                        <svg viewBox="0 0 128 128" width="128" height="128" aria-hidden="true">
                          <circle cx="64" cy="64" r="56" fill="none" stroke="#e5e7eb" stroke-width="16"></circle>
                          <circle cx="64" cy="64" r="56" fill="none" stroke-width="16" stroke-linecap="round" :class="`g-${hostGauge.tone}`" :stroke-dasharray="`${hostGauge.percent * 3.51} 351.86`" transform="rotate(-90 64 64)"></circle>
                        </svg>
                        <div class="cpu-gauge-center">
                          <p class="cpu-gauge-num" :class="`t-${hostGauge.tone}`">{{ pct(hostGauge.value) }}</p>
                          <p class="cpu-gauge-cap">CPU Hôte</p>
                        </div>
                      </div>
                      <div class="cpu-tiles">
                        <div class="cpu-tile" :class="cpuTileTone(cpuUsage?.db_cpu_ratio ?? null)">
                          <p class="cpu-tile-val">{{ pct(cpuUsage?.db_cpu_ratio ?? null) }}</p>
                          <p class="cpu-tile-label">DB CPU Time</p>
                        </div>
                        <div class="cpu-tile" :class="cpuTileTone(cpuUsage?.db_wait_ratio ?? null)">
                          <p class="cpu-tile-val">{{ pct(cpuUsage?.db_wait_ratio ?? null) }}</p>
                          <p class="cpu-tile-label">Wait Time</p>
                        </div>
                      </div>
                      <div class="cpu-kv">
                        <div class="cpu-kv-row"><span>Temps de réponse</span><span class="pill-outline">{{ fmtCo(cpuUsage?.response_time_ms ?? 0) }} ms</span></div>
                        <div class="cpu-kv-row"><span>CPU par seconde</span><strong>{{ fmtCo(cpuUsage?.cpu_usage_per_sec ?? 0) }}</strong></div>
                      </div>
                    </template>
                    <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucune donnée CPU disponible</p></div>
                  </article>

                  <article class="content-card with-sep">
                    <div class="card-head"><h3><i class="pi pi-chart-line card-ico-blue" aria-hidden="true"></i>Indicateurs Avancés</h3></div>
                    <template v-if="advanced?.data_available">
                      <div class="aas-box" :class="`t-${aasBox.tone}`">
                        <div class="aas-box-head">
                          <div class="aas-box-title">
                            <i class="pi pi-wave-pulse" aria-hidden="true"></i>
                            <span>Sessions Actives Moyennes (AAS)</span>
                            <button type="button" class="aas-info" title="Qu'est-ce que l'AAS ? L'AAS (Average Active Sessions) représente le nombre moyen de sessions Oracle exécutant activement des requêtes SQL à un instant donné. AAS &lt; CPUs : capacité disponible. AAS ≈ CPUs : charge optimale. AAS &gt; CPUs : file d'attente CPU." aria-label="Qu'est-ce que l'AAS ?"><i class="pi pi-question-circle" aria-hidden="true"></i></button>
                          </div>
                          <span class="aas-badge" :class="`t-${aasBox.tone}`">{{ aasBox.badge }}</span>
                        </div>
                        <div class="aas-scale-top"><span>0</span><span class="aas-scale-mid">AAS / CPU = {{ fmtCo(aasBox.ratio) }}</span><span>2+</span></div>
                        <div class="aas-track"><div :class="`t-${aasBox.tone}`" :style="{ width: `${aasBox.barWidth}%` }"></div></div>
                        <div class="aas-scale-bottom" :class="{ idle: cpuIdle }"><span class="eff">Efficace</span><span class="sep">|</span><span class="sat">Saturé</span></div>
                        <div class="aas-tiles">
                          <div class="aas-tile"><p class="num" :class="`t-${aasBox.tone}`">{{ aasBox.aas }}</p><p class="lbl">AAS</p></div>
                          <div class="aas-tile"><p class="num t-gray">{{ aasBox.cpuCount }}</p><p class="lbl">Nombre de CPUs</p></div>
                          <div class="aas-tile"><p class="num" :class="`t-${aasBox.tone}`">{{ aasBox.ratio }}</p><p class="lbl">Ratio AAS/CPU</p></div>
                        </div>
                      </div>
                      <div class="dbtime-row">
                        <div class="dbtime-line">
                          <span class="dbtime-label"><i class="pi pi-clock" aria-hidden="true"></i>DB Time</span>
                          <span class="dbtime-val">{{ fmtCo(advanced?.db_time_per_sec ?? 0) }}<span class="dbtime-unit"> sec/sec</span></span>
                        </div>
                        <p class="dbtime-desc">Temps total passé à traiter des requêtes (CPU + Wait). Métrique clé de charge Oracle.</p>
                      </div>
                      <div class="interp-box">
                        <i class="pi pi-lightbulb" aria-hidden="true"></i>
                        <div class="interp-body">
                          <p class="interp-title">Interprétation</p>
                          <p class="interp-text" :class="`t-${cpuInterpretation.tone}`">{{ cpuInterpretation.text }}</p>
                        </div>
                      </div>
                      <div class="wait-block">
                        <div class="wait-head"><h4><i class="pi pi-clock" aria-hidden="true"></i>Répartition des Attentes</h4><span class="wait-sub">(hors Idle)</span></div>
                        <div v-if="waitRows.length" class="wait-list">
                          <div v-for="row in waitRows" :key="row.label" class="wait-row"><span class="wait-label" :title="row.label">{{ row.label }}</span><div class="wait-bar"><div :style="{ width: barWidth(row.pct), background: row.color }"></div></div><span class="wait-val">{{ pct(row.pct) }}</span></div>
                        </div>
                        <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucune attente collectée</p></div>
                        <div v-if="waitRows.length" class="wait-legend"><span v-for="row in waitRows" :key="`legend-${row.label}`"><i class="lg" :style="{ background: row.color }"></i>{{ row.label }}</span></div>
                      </div>
                    </template>
                    <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Les métriques avancées ne sont pas disponibles pour cette collecte.</p></div>
                  </article>
                </div>

                <div class="two-col mt16">
                  <article class="content-card with-sep">
                    <div class="card-head"><h3><i class="pi pi-users card-ico-orange" aria-hidden="true"></i>Top Sessions par CPU</h3></div>
                    <div v-if="topSessions.length" class="sess-list">
                      <div v-for="(row, index) in topSessions" :key="`${row.sid}-${index}`" class="sess-row">
                        <div class="sess-left">
                          <span class="sid-badge">{{ row.sid ?? '—' }}</span>
                          <div class="sess-id">
                            <p class="sess-name">{{ row.username ?? '—' }}</p>
                            <p class="sess-prog" :title="row.program ?? ''">{{ row.program || 'N/A' }}</p>
                          </div>
                        </div>
                        <div class="sess-right">
                          <p class="sess-cpu">{{ fmtCo(row.cpu_seconds ?? 0) }}</p>
                          <p class="sess-status" :class="{ active: row.status === 'ACTIVE' }">{{ row.status ?? '—' }}</p>
                        </div>
                      </div>
                    </div>
                    <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucune session consommatrice détectée</p></div>
                  </article>

                  <article class="content-card with-sep">
                    <div class="card-head row">
                      <h3><i class="pi pi-file card-ico-orange" aria-hidden="true"></i>Top SQL par consommation CPU</h3>
                      <span class="cumul-pill" title="Valeurs cumulatives — Ces temps CPU sont cumulés depuis le chargement du SQL dans le shared pool (souvent depuis le dernier redémarrage de la base). Astuce : regardez le « CPU/exec » pour évaluer l'efficacité de chaque requête."><i class="pi pi-clock" aria-hidden="true"></i>Cumul</span>
                    </div>
                    <div v-if="topSql.length" class="sql-list">
                      <div v-for="(row, index) in topSql" :key="`${row.sql_id}-${index}`" class="sql-row" :class="sqlTone(sqlPerExec(row))">
                        <div class="sql-row-top">
                          <div class="sql-row-badges">
                            <span class="sid-badge">{{ row.sql_id ?? '—' }}</span>
                            <span v-if="isPlsql(row.sql_text)" class="plsql-badge" title="Bloc PL/SQL (souvent un job planifié ou un batch) : un temps par exécution élevé y est fréquent et généralement attendu.">PL/SQL</span>
                          </div>
                          <div class="sql-row-nums">
                            <span class="sql-total">{{ fmtCo(row.cpu_seconds ?? 0) }}</span>
                            <span class="sql-perexec" :class="`t-${sqlTone(sqlPerExec(row))}`">({{ perExecLabel(sqlPerExec(row)) }}/exec)</span>
                          </div>
                        </div>
                        <p class="sql-text" :title="row.sql_text ?? ''">{{ row.sql_text || '—' }}</p>
                        <div class="sql-meta">
                          <span>Exécutions: {{ fmtInt(asNumber(row.executions) ?? 0) }}</span>
                          <span>{{ row.schema ?? '—' }}</span>
                        </div>
                      </div>
                      <div class="sql-legend">
                        <div class="sql-legend-row">
                          <span class="sql-legend-title">CPU par exécution :</span>
                          <span class="sql-leg"><i class="lg" style="background:#4ade80"></i>&lt; 10 ms</span>
                          <span class="sql-leg"><i class="lg" style="background:#facc15"></i>10-100 ms</span>
                          <span class="sql-leg"><i class="lg" style="background:#fb923c"></i>100 ms - 1 s</span>
                          <span class="sql-leg"><i class="lg" style="background:#f87171"></i>≥ 1 s</span>
                        </div>
                        <p class="sql-note">Un temps par exécution élevé signale une requête à examiner, pas une alerte : c'est courant et généralement attendu pour les batchs et jobs planifiés (PL/SQL).</p>
                      </div>
                    </div>
                    <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucune donnée CPU disponible</p></div>
                  </article>
                </div>
              </div>

              <!-- IO & CACHE -->
              <div v-else-if="activeTab === 'io'" class="tab-pane">
                <div v-if="loadState.isDbIdle" class="info-banner idle"><i class="pi pi-info-circle"></i><div><p>Base peu active — les statistiques I/O cumulées reflètent l'historique depuis le démarrage.</p></div></div>
                <div class="two-col">
                  <article class="content-card with-sep">
                    <div class="card-head row">
                      <h3><i class="pi pi-database card-ico-blue" aria-hidden="true"></i>Buffer Cache</h3>
                      <span class="cache-badge" :class="`t-${cacheView(bufferCache?.hit_ratio ?? null).tone}`">{{ cacheView(bufferCache?.hit_ratio ?? null).label }}</span>
                    </div>
                    <div class="cache-block">
                      <div class="cache-hit-row">
                        <span class="cache-hit-label" title="Qu'est-ce que le Buffer Cache ? Le Buffer Cache stocke les blocs de données en mémoire pour éviter les lectures disque coûteuses. Plus le Hit Ratio est élevé, plus la base est performante. Seuils : ≥95% Excellent | ≥90% Optimal | ≥85% À surveiller | ≥80% Attention | <80% Critique">Hit Ratio<i class="pi pi-info-circle cache-info" aria-hidden="true"></i></span>
                        <span class="cache-hit-val" :style="{ color: cacheValueColor(cacheView(bufferCache?.hit_ratio ?? null).tone) }">{{ pct(bufferCache?.hit_ratio ?? null) }}</span>
                      </div>
                      <div class="cache-bar"><div :style="{ width: barWidth(bufferCache?.hit_ratio ?? null), background: cacheBarColor(cacheView(bufferCache?.hit_ratio ?? null).tone) }"></div></div>
                      <p class="cache-desc">Pourcentage de lectures satisfaites depuis le cache mémoire</p>
                      <div class="cache-kv">
                        <div class="cache-kv-row"><span>Lectures logiques</span><strong>{{ fmtInt(bufferCache?.logical_reads ?? null) }}</strong></div>
                        <div class="cache-kv-row"><span>Lectures physiques</span><strong>{{ fmtInt(bufferCache?.physical_reads ?? null) }}</strong></div>
                        <div class="cache-kv-row accent" :class="avoidedTone(bufferCache?.hit_ratio ?? null)">
                          <span class="cache-kv-label"><i class="pi" :class="(bufferCache?.hit_ratio ?? 0) >= 90 ? 'pi-check-circle' : 'pi-exclamation-triangle'" aria-hidden="true"></i>Lectures évitées</span>
                          <strong>{{ fmtInt(bufferAvoided) }} ({{ pct(bufferCache?.hit_ratio ?? null) }})</strong>
                        </div>
                        <p class="cum-note"><i class="pi pi-info-circle" aria-hidden="true"></i>Valeurs cumulées depuis le démarrage de l'instance</p>
                      </div>
                    </div>
                    <div class="cache-interp">
                      <i class="pi" :class="bufferInterp.tone === 'green' ? 'pi-check-circle' : 'pi-exclamation-triangle'" :style="{ color: cacheBarColor(bufferInterp.tone) }" aria-hidden="true"></i>
                      <div class="cache-interp-body">
                        <span class="cache-interp-text">{{ bufferInterp.text }}</span>
                        <p v-if="bufferInterp.note" class="cache-interp-note">{{ bufferInterp.note }}</p>
                      </div>
                    </div>
                  </article>

                  <article class="content-card with-sep">
                    <div class="card-head row">
                      <h3><i class="pi pi-book card-ico-blue" aria-hidden="true"></i>Library Cache</h3>
                      <span class="cache-badge" :class="`t-${cacheView(libraryCache?.hit_ratio ?? null).tone}`">{{ cacheView(libraryCache?.hit_ratio ?? null).label }}</span>
                    </div>
                    <div class="cache-block">
                      <div class="cache-hit-row">
                        <span class="cache-hit-label" title="Qu'est-ce que le Library Cache ? Le Library Cache stocke les plans d'exécution SQL analysés. Un bon ratio évite les recompilations coûteuses (hard parse). Pins = nombre total de demandes d'exécution SQL. Reloads = recompilations forcées (à minimiser).">Hit Ratio<i class="pi pi-info-circle cache-info" aria-hidden="true"></i></span>
                        <span class="cache-hit-val" :style="{ color: cacheValueColor(cacheView(libraryCache?.hit_ratio ?? null).tone) }">{{ pct(libraryCache?.hit_ratio ?? null) }}</span>
                      </div>
                      <div class="cache-bar"><div :style="{ width: barWidth(libraryCache?.hit_ratio ?? null), background: cacheBarColor(cacheView(libraryCache?.hit_ratio ?? null).tone) }"></div></div>
                      <p class="cache-desc">Pourcentage de requêtes SQL réutilisées sans recompilation</p>
                      <div class="cache-kv">
                        <div class="cache-kv-row"><span>Pins (exécutions)</span><strong>{{ fmtInt(libraryCache?.pins ?? null) }}</strong></div>
                        <div class="cache-kv-row"><span>Hits (réutilisations)</span><strong>{{ fmtInt(libraryCache?.hits ?? null) }}</strong></div>
                        <div class="cache-kv-row" :class="{ accent: reloadsAttention }">
                          <span class="cache-kv-label">Reloads (recompilations)</span>
                          <strong>{{ fmtInt(libraryCache?.reloads ?? null) }} ({{ pct(libraryReloadPct) }})</strong>
                        </div>
                        <p class="cum-note"><i class="pi pi-info-circle" aria-hidden="true"></i>Valeurs cumulées depuis le démarrage de l'instance</p>
                      </div>
                    </div>
                    <div class="cache-interp">
                      <i class="pi" :class="libraryInterp.tone === 'green' ? 'pi-check-circle' : 'pi-exclamation-triangle'" :style="{ color: cacheBarColor(libraryInterp.tone) }" aria-hidden="true"></i>
                      <div class="cache-interp-body">
                        <span class="cache-interp-text">{{ libraryInterp.text }}</span>
                        <p v-if="libraryInterp.note" class="cache-interp-note" :class="libraryInterp.noteTone">{{ libraryInterp.note }}</p>
                      </div>
                    </div>
                  </article>
                </div>

                <article class="content-card with-sep mt16">
                  <div class="card-head"><h3><i class="pi pi-server card-ico-slate" aria-hidden="true"></i>Activité I/O disque</h3></div>
                  <div class="io-tiles">
                    <div class="io-tile blue"><i class="pi pi-server" aria-hidden="true"></i><p class="v">{{ fmtCo(ioActivity.reads) }}</p><p class="l">Lectures physiques</p></div>
                    <div class="io-tile green"><i class="pi pi-save" aria-hidden="true"></i><p class="v">{{ fmtCo(ioActivity.writes) }}</p><p class="l">Écritures physiques</p></div>
                    <div class="io-tile slate"><i class="pi pi-database" aria-hidden="true"></i><p class="v">{{ fmtCo(ioActivity.logical) }}</p><p class="l">Lectures logiques</p></div>
                  </div>
                  <div v-if="ioActivity.hasData" class="ratio-box">
                    <h5 class="ratio-title"><i class="pi pi-chart-bar" aria-hidden="true"></i>Ratio Lectures / Écritures</h5>
                    <div class="ratio-track">
                      <div class="r-read" :style="{ width: `${ioActivity.readPct}%` }" :title="`Lectures: ${ioActivity.readPct.toFixed(1)}%`"></div>
                      <div class="r-write" :style="{ width: `${ioActivity.writePct}%` }" :title="`Écritures: ${ioActivity.writePct.toFixed(1)}%`"></div>
                    </div>
                    <div class="ratio-legend2"><span class="rl-read">● Lectures: {{ ioActivity.readPct.toFixed(1) }}%</span><span class="rl-write">● Écritures: {{ ioActivity.writePct.toFixed(1) }}%</span></div>
                  </div>
                  <p class="cum-note"><i class="pi pi-info-circle" aria-hidden="true"></i>Valeurs cumulées depuis le démarrage de l'instance</p>
                </article>

                <article class="content-card with-sep mt16">
                  <div class="card-head"><h3><i class="pi pi-chart-bar card-ico-slate" aria-hidden="true"></i>Top segments par I/O</h3></div>
                  <div v-if="topSegments.length" class="seg-list2">
                    <div v-for="(seg, index) in topSegments" :key="`${seg.name}-${index}`" class="seg-card">
                      <div class="seg-card-top">
                        <div class="seg-card-id">
                          <p class="seg-card-name">{{ seg.name }}</p>
                          <p class="seg-card-meta">{{ seg.meta }}</p>
                        </div>
                        <span class="seg-pill">{{ fmtCo(seg.total ?? 0) }} Total I/O</span>
                      </div>
                      <div class="seg-track">
                        <div class="sr" :style="{ width: segWidth(seg, 'reads') }"></div>
                        <div class="sw" :style="{ width: segWidth(seg, 'writes') }"></div>
                      </div>
                      <div class="seg-legend">
                        <span><i class="seg-dot rd"></i>Lectures: {{ fmtCo(seg.reads) }}</span>
                        <span><i class="seg-dot wr"></i>Écritures: {{ fmtCo(seg.writes) }}</span>
                      </div>
                    </div>
                    <p class="cum-note"><i class="pi pi-info-circle" aria-hidden="true"></i>Valeurs cumulées depuis le démarrage de l'instance</p>
                  </div>
                  <div v-else class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucun segment I/O collecté</p></div>
                </article>
              </div>

              <!-- HELP -->
              <div v-else class="tab-pane">
                <SupervisionHelpGuide />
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
.db-top-right{display:flex;align-items:center;justify-content:flex-end;gap:1rem}.header-actions{display:flex;align-items:center;gap:.5rem}
.db-header-bottom{display:flex;align-items:center;justify-content:flex-start;gap:1.5rem;padding:.375rem 2rem;background:rgba(255,247,237,.6);border-top:1px solid #ffedd5}.meta-row{display:flex;align-items:center;gap:1.5rem;font-size:.75rem;color:#374151;flex-wrap:wrap}.meta-item{display:inline-flex;align-items:center;gap:.35rem}.meta-label{color:var(--perf-muted)}.meta-row strong{font-weight:600;color:var(--perf-text)}.meta-sep{color:#fdba74}.meta-ico{color:#9ca3af;font-size:.75rem}
.ghost-btn{display:inline-flex;align-items:center;gap:.45rem;height:32px;padding:0 .75rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.375rem;font-size:.875rem;font-weight:600}.ghost-btn.danger{color:#b91c1c;border-color:#fca5a5}.ghost-btn i{font-size:.9rem;color:currentColor}.ghost-btn:disabled{opacity:.7;cursor:not-allowed}
.detail-content{padding:1.5rem 2rem 2rem}
.panel,.content-card{background:var(--perf-card);border:1px solid var(--perf-border);border-radius:.75rem;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.perf-hero-card{overflow:hidden;border-radius:.75rem;margin-bottom:1.5rem;box-shadow:0 10px 24px rgba(15,23,42,.08);transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.perf-hero-card.perf-hero-card:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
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
.perf-kpi{border-radius:.5rem;border:1px solid #e2e8f0;background:linear-gradient(135deg,#f8fafc,#f1f5f9);padding:1rem 1rem 1rem;box-shadow:0 1px 2px rgba(15,23,42,.04);transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.perf-kpi.perf-kpi:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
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

.perf-tabs{overflow:hidden;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.perf-tabs.perf-tabs:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f9fafb;overflow-x:auto}
.tab-btn{position:relative;flex:1 1 0;justify-content:center;appearance:none;border:0;background:transparent;padding:1rem 1.5rem;font-size:.875rem;font-weight:500;color:#4b5563;cursor:pointer;display:inline-flex;align-items:center;gap:.5rem;white-space:nowrap}
.tab-btn::after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:transparent}
.tab-btn:hover{color:#111827;background:#f3f4f6}.tab-btn.active{color:#ea580c;font-weight:600;background:#fff;box-shadow:0 1px 2px0 rgba(0,0,0,.1)}.tab-btn.active::after{background:#f97316}
.tab-ico{font-size:1.1rem;color:#9ca3af}
.tab-btn.active .tab-ico{color:#ea580c}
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
.legend-row,.ratio-legend,.wait-legend{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:.75rem;padding-top:.75rem;border-top:1px solid #e2e8f0;font-size:.75rem;color:#4b5563}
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
.muted{color:#6b7280;font-size:.82rem;font-weight:500}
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
.mem-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:.5rem;font-size:.875rem;color:#4b5563}
.mem-pct{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700;font-size:1rem;color:#475569}
.mem-pct.tone-good{color:#16a34a}.mem-pct.tone-warn{color:#a16207}.mem-pct.tone-orange{color:#c2410c}.mem-pct.tone-crit{color:#dc2626}.mem-pct.tone-info{color:#64748b}
.mem-bar{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}
.mem-bar.pga{height:8px}
.mem-bar div{height:100%;border-radius:999px;background:#94a3b8}
.mem-bar div.tone-good{background:#22c55e}.mem-bar div.tone-warn{background:#eab308}.mem-bar div.tone-orange{background:#f97316}.mem-bar div.tone-crit{background:#ef4444}.mem-bar div.tone-slate{background:#94a3b8}.mem-bar div.tone-info{background:#94a3b8}
.mem-scale{display:flex;justify-content:space-between;margin-top:.5rem;font-size:.75rem;color:#6b7280}
.mem-caption{margin-top:.5rem;font-size:.75rem;color:#4b5563}
.mem-kv{display:flex;flex-direction:column;gap:.5rem;margin-top:1rem;padding-top:1rem;border-top:1px solid #e5e7eb}
.mem-kv-row{display:flex;justify-content:space-between;gap:1rem;font-size:.875rem}
.mem-kv-row span{color:#374151}
.mem-kv-row strong{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:500;color:#111827}
.mem-kv-row strong.v-blue{color:#2563eb;font-weight:600}
.mem-kv-row strong.v-red{color:#dc2626;font-weight:600}
.mem-kv-row strong.v-gray{color:#4b5563}
.mem-kv-row strong.v-green{color:#16a34a}
.v-sub{margin-left:.25rem;font-size:.75rem;font-weight:400;color:#9ca3af}
.mem-block{margin-top:1rem;padding-top:1rem;border-top:1px solid #e5e7eb}
.mem-block-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem}
.mem-block-title{margin:0 0 .75rem;font-size:.875rem;font-weight:500;color:#374151}
.mem-block-head .mem-block-title{margin-bottom:0}
.mem-info-btn{display:flex;align-items:center;justify-content:center;width:1.5rem;height:1.5rem;appearance:none;border:0;background:transparent;color:#9ca3af;font-size:.875rem;cursor:pointer}
.mem-info-btn:hover{color:#4b5563}
.card-ico-blue{color:#2563eb}
.sga-comp-list{display:flex;flex-direction:column;gap:.5rem;margin-top:.75rem}
.sga-comp-row{display:flex;align-items:center;justify-content:space-between;gap:1rem}
.sga-comp-left{display:flex;align-items:center;gap:.5rem;min-width:0}
.sga-comp-dot{width:12px;height:12px;border-radius:999px;flex-shrink:0}
.sga-comp-dot.d0{background:#3b82f6}.sga-comp-dot.d1{background:#60a5fa}.sga-comp-dot.d2{background:#93c5fd}.sga-comp-dot.d3{background:#bfdbfe}
.sga-comp-name{font-size:.75rem;color:#111827}
.sga-comp-badge{padding:.125rem .5rem;border:1px solid #e5e7eb;border-radius:.25rem;background:#fff;font-size:.6875rem;font-weight:600;color:#374151}
.sga-comp-size{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.75rem;color:#111827}
.big-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden}.big-bar div{height:100%;border-radius:999px;background:#94a3b8}.big-bar.blue div{background:linear-gradient(90deg,#60a5fa,#2563eb)}
.kv-grid{display:flex;flex-direction:column;gap:.5rem;margin-top:1rem;padding-top:1rem;border-top:1px solid #e2e8f0}.kv-grid.two,.kv-grid.three,.kv-grid.four{grid-template-columns:none}.kv{display:flex;justify-content:space-between;gap:1rem;padding:.5rem 0;border-bottom:1px solid #f1f5f9;background:transparent;border-radius:0}.kv span{font-size:.875rem;color:var(--perf-muted);line-height:1.35}.kv strong{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;color:var(--perf-text)}.kv.center{text-align:left}
.sub-title{margin:1rem 0 .5rem;font-size:.875rem;color:#374151;font-weight:700}
.comp-list{display:flex;flex-direction:column;gap:.5rem}.comp-row{display:flex;justify-content:space-between;gap:1rem;align-items:center;padding:.5rem .75rem;border:1px solid #e2e8f0;border-radius:.5rem}.comp-name{font-size:.875rem;font-weight:600;color:#374151}.comp-tag{font-size:.75rem;color:var(--perf-muted);margin-top:.15rem}.comp-size{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;font-weight:700;color:var(--perf-text)}
.workarea{display:flex;flex-direction:column;gap:.75rem;margin-top:.75rem}
.wa-bar{display:flex;height:16px;border-radius:999px;overflow:hidden;background:#f3f4f6}
.wa-seg{height:100%}
.wa-seg.good{background:#22c55e}.wa-seg.warn{background:#eab308}.wa-seg.crit{background:#ef4444}
.wa-legend-dyn{display:flex;flex-wrap:wrap;gap:.75rem;font-size:.75rem;color:#6b7280}
.wa-leg{display:inline-flex;align-items:center;gap:.35rem}
.wa-leg b{font-weight:600}
.wa-leg .t-good{color:#15803d}.wa-leg .t-warn{color:#a16207}.wa-leg .t-crit{color:#b91c1c}
.wa-banner{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.5rem;border:1px solid;border-radius:.5rem;font-size:.75rem;font-weight:500;text-align:center}
.wa-banner.good{background:#f0fdf4;border-color:#bbf7d0;color:#15803d}
.wa-banner.warn{background:#fffbeb;border-color:#fde68a;color:#a16207}
.wa-banner.crit{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
.dist-donut{display:flex;flex-direction:column;align-items:center;gap:.75rem;margin-top:.75rem}
.dist-donut svg{width:150px;height:150px}
.dist-labels{display:flex;flex-wrap:wrap;justify-content:center;gap:1rem;font-size:.875rem;font-weight:500;color:#374151}
.dist-label{display:inline-flex;align-items:center;gap:.35rem}
.head-ico-yellow{color:#ca8a04;font-size:1.1rem}
.mem-idle-note{display:flex;gap:.5rem;align-items:flex-start;padding:.75rem;margin-bottom:.75rem;background:#f8fafc;border:1px solid #e2e8f0;border-radius:.5rem;font-size:.8125rem;color:#475569;line-height:1.5}
.mem-idle-note i{color:#64748b;margin-top:.125rem;flex-shrink:0}
.mem-idle-note p{margin:0}
.mem-no-action{display:flex;gap:.75rem;align-items:flex-start;padding:.75rem;background:#eff6ff;border:1px solid #dbeafe;border-radius:.5rem}
.mem-no-action>i{color:#2563eb;font-size:1rem;margin-top:.125rem;flex-shrink:0}
.mem-no-action-body{min-width:0}
.mem-no-action-title{margin:0 0 .25rem;font-size:.875rem;font-weight:600;color:#1e3a8a}
.mem-no-action-desc{margin:0;font-size:.8125rem;line-height:1.5;color:#1e40af}
.mem-no-action-foot{margin:.5rem 0 0;font-size:.75rem;color:#1d4ed8;line-height:1.45}

/* CPU */
.info-banner{display:flex;gap:.75rem;align-items:flex-start;padding:.75rem 1rem;border-radius:.5rem;margin-bottom:1rem;border:1px solid #e5e7eb;font-size:.875rem;line-height:1.5}.info-banner.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}.info-banner.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.info-banner.idle{background:#f8fafc;border-color:#cbd5e1;color:#334155}.info-banner.idle i{color:#475569}.info-banner.idle strong{color:#334155}.info-banner.idle p{color:#475569}.info-banner i{margin-top:.1rem}.info-banner p{margin:.15rem 0 0;font-weight:500}
.card-ico-orange{color:#ea580c}
.cpu-gauge2{position:relative;width:128px;height:128px;margin:.25rem auto .75rem}
.cpu-gauge2 svg{display:block}
.cpu-gauge2 circle.g-slate{stroke:#94a3b8}.cpu-gauge2 circle.g-good{stroke:#22c55e}.cpu-gauge2 circle.g-warn{stroke:#eab308}.cpu-gauge2 circle.g-orange{stroke:#f97316}.cpu-gauge2 circle.g-crit{stroke:#ef4444}
.cpu-gauge-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.cpu-gauge-num{margin:0;font-size:1.875rem;font-weight:700;line-height:1;color:#475569}
.cpu-gauge-num.t-good{color:#16a34a}.cpu-gauge-num.t-warn{color:#a16207}.cpu-gauge-num.t-orange{color:#c2410c}.cpu-gauge-num.t-crit{color:#dc2626}.cpu-gauge-num.t-slate{color:#475569}
.cpu-gauge-cap{margin:.35rem 0 0;font-size:.75rem;color:#6b7280}
.cpu-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;padding-top:1rem;border-top:1px solid #e5e7eb}
.cpu-tile{padding:.75rem;border-radius:.5rem;text-align:center;background:linear-gradient(135deg,#f8fafc,#e2e8f0)}
.cpu-tile.good{background:linear-gradient(135deg,#f0fdf4,#dcfce7)}
.cpu-tile.warn{background:linear-gradient(135deg,#fefce8,#fef9c3)}
.cpu-tile.orange{background:linear-gradient(135deg,#fff7ed,#ffedd5)}
.cpu-tile.crit{background:linear-gradient(135deg,#fef2f2,#fee2e2)}
.cpu-tile.slate{background:linear-gradient(135deg,#f8fafc,#e2e8f0)}
.cpu-tile-val{margin:0;font-size:1.5rem;font-weight:700;color:#475569}
.cpu-tile.good .cpu-tile-val{color:#16a34a}.cpu-tile.warn .cpu-tile-val{color:#a16207}.cpu-tile.orange .cpu-tile-val{color:#c2410c}.cpu-tile.crit .cpu-tile-val{color:#dc2626}
.cpu-tile-label{margin:.25rem 0 0;font-size:.75rem;color:#6b7280}
.cpu-kv{display:flex;flex-direction:column;gap:.5rem;margin-top:1rem;padding-top:1rem;border-top:1px solid #e5e7eb}
.cpu-kv-row{display:flex;align-items:center;justify-content:space-between;gap:1rem;font-size:.875rem}
.cpu-kv-row span{color:#374151}
.cpu-kv-row strong{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:500;color:#111827}
.pill-outline{display:inline-flex;align-items:center;padding:.125rem .5rem;border:1px solid #e5e7eb;border-radius:.375rem;background:#fff;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.75rem;font-weight:600;color:#374151}
.aas-box{padding:1rem;border-width:2px;border-style:solid;border-radius:.5rem}
.aas-box.t-slate{background:#f1f5f9;border-color:#cbd5e1}
.aas-box.t-blue{background:#eff6ff;border-color:#93c5fd}
.aas-box.t-green{background:#f0fdf4;border-color:#86efac}
.aas-box.t-yellow{background:#fefce8;color:#a16207;border-color:#fde047}
.aas-box.t-orange{background:#fff7ed;border-color:#fdba74}
.aas-box.t-red{background:#fef2f2;border-color:#fca5a5}
.aas-box-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.75rem}
.aas-box-title{display:flex;align-items:center;gap:.5rem;font-size:.875rem;font-weight:600;color:#111827}
.aas-box.t-yellow .aas-box-title{color:#854d0e}.aas-box.t-orange .aas-box-title{color:#9a3412}.aas-box.t-red .aas-box-title{color:#991b1b}.aas-box.t-blue .aas-box-title{color:#1e40af}.aas-box.t-green .aas-box-title{color:#166534}
.aas-box-title>span:first-of-type{margin-left:0}
.aas-box-title .pi-wave-pulse{color:#2563eb}
.aas-info{display:flex;align-items:center;appearance:none;border:0;background:transparent;color:#9ca3af;font-size:.875rem;cursor:pointer}
.aas-info:hover{color:#2563eb}
.aas-badge{display:inline-flex;align-items:center;padding:.125rem .5rem;border-radius:.375rem;font-size:.75rem;font-weight:600;white-space:nowrap}
.aas-badge.t-slate{background:#e2e8f0;color:#334155}
.aas-badge.t-blue{background:#3b82f6;color:#fff}
.aas-badge.t-green{background:#22c55e;color:#fff}
.aas-badge.t-yellow{background:#eab308;color:#fff}
.aas-badge.t-orange{background:#f97316;color:#fff}
.aas-badge.t-red{background:#ef4444;color:#fff}
.aas-scale-top{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:.25rem;font-size:.75rem;color:#6b7280}
.aas-scale-mid{font-weight:500;color:#374151}
.aas-track{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}
.aas-track div{height:100%;border-radius:999px;background:#22c55e;transition:width .5s}
.aas-track div.t-slate{background:#94a3b8}.aas-track div.t-blue{background:#60a5fa}.aas-track div.t-green{background:#22c55e}.aas-track div.t-yellow{background:#eab308}.aas-track div.t-orange{background:#f97316}.aas-track div.t-red{background:#ef4444}
.aas-scale-bottom{display:flex;justify-content:space-between;margin-top:.25rem;font-size:.75rem}
.aas-scale-bottom .eff{color:#16a34a}
.aas-scale-bottom .sep{color:#eab308}
.aas-scale-bottom .sat{color:#ef4444}
.aas-scale-bottom.idle .eff,.aas-scale-bottom.idle .sat{color:#94a3b8}
.aas-scale-bottom.idle .sep{color:#cbd5e1}
.aas-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem;margin-top:.75rem;text-align:center}
.aas-tile{padding:.5rem;border-radius:.375rem;background:rgba(255,255,255,.5)}
.aas-tile .num{margin:0;font-size:1.5rem;font-weight:700;color:#475569}
.aas-tile .num.t-green{color:#16a34a}.aas-tile .num.t-yellow{color:#a16207}.aas-tile .num.t-orange{color:#c2410c}.aas-tile .num.t-red{color:#dc2626}.aas-tile .num.t-slate{color:#475569}.aas-tile .num.t-blue{color:#1d4ed8}.aas-tile .num.t-gray{color:#374151}
.aas-tile .lbl{margin:.15rem 0 0;font-size:.75rem;font-weight:500;color:#4b5563}
.dbtime-row{margin-top:.75rem;padding:.75rem;border:1px solid #e2e8f0;border-radius:.5rem;background:#f8fafc}
.dbtime-line{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.dbtime-label{display:flex;align-items:center;gap:.5rem;font-size:.875rem;font-weight:500;color:#0f172a}
.dbtime-label .pi-clock{color:#475569}
.dbtime-val{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:1.125rem;font-weight:700;color:#334155}
.dbtime-unit{font-size:.875rem;font-weight:400}
.dbtime-desc{margin:.35rem 0 0;font-size:.75rem;color:#475569;line-height:1.5}
.interp-box{display:flex;gap:.625rem;align-items:flex-start;margin-top:.75rem;padding:.75rem;background:#eff6ff;border:1px solid #bfdbfe;border-radius:.5rem}
.interp-box>i{color:#2563eb;margin-top:.125rem}
.interp-body{min-width:0}
.interp-title{margin:0 0 .25rem;font-size:.875rem;font-weight:500;color:#1e3a8a}
.interp-text{margin:0;font-size:.875rem;line-height:1.55;color:#475569}
.interp-text.t-slate{color:#475569}.interp-text.t-blue{color:#1d4ed8}.interp-text.t-green{color:#15803d}.interp-text.t-yellow{color:#a16207}.interp-text.t-orange{color:#c2410c}.interp-text.t-red{color:#dc2626}
.wait-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.75rem}
.wait-head h4{display:flex;align-items:center;gap:.5rem;margin:0;font-size:.875rem;font-weight:500;color:#374151}
.wait-head h4 .pi-clock{color:#f97316}
.wait-sub{font-size:.75rem;color:#9ca3af}
.sess-list{display:flex;flex-direction:column;gap:.5rem}
.sess-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.5rem;background:#f9fafb;border-radius:.375rem;transition:background-color .15s}
.sess-row:hover{background:#f3f4f6}
.sess-left{display:flex;align-items:center;gap:.75rem;min-width:0}
.sid-badge{display:inline-flex;align-items:center;padding:.125rem .5rem;border:1px solid #e5e7eb;border-radius:.375rem;background:#fff;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.75rem;color:#374151}
.sess-id{min-width:0}
.sess-name{margin:0;font-size:.875rem;font-weight:500;color:#111827}
.sess-prog{margin:.1rem 0 0;font-size:.75rem;color:#6b7280;max-width:10rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sess-right{text-align:right;flex-shrink:0}
.sess-cpu{margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;color:#4b5563}
.sess-status{margin:.1rem 0 0;font-size:.6875rem;color:#9ca3af}
.sess-status.active{color:#16a34a;font-weight:600}
.cumul-pill{display:inline-flex;align-items:center;gap:.35rem;padding:.125rem .5rem;border:1px solid #e5e7eb;border-radius:.375rem;background:#f8fafc;font-size:.75rem;font-weight:600;color:#475569;cursor:help}
.cumul-pill .pi-clock{font-size:.6875rem;color:#64748b}
.sql-list{display:flex;flex-direction:column;gap:.5rem}
.sql-row{padding:.5rem;border-radius:.375rem;border-left:2px solid;transition:background-color .15s}
.sql-row.good{background:#f9fafb;border-left-color:#4ade80}
.sql-row.warn{background:#fefce8;border-left-color:#facc15}
.sql-row.orange{background:#fff7ed;border-left-color:#fb923c}
.sql-row.crit{background:#fef2f2;border-left-color:#f87171}
.sql-row.good:hover{background:#f3f4f6}
.sql-row.warn:hover{background:#fef9c3}
.sql-row.orange:hover{background:#ffedd5}
.sql-row.crit:hover{background:#fee2e2}
.sql-row-top{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.25rem}
.sql-row-badges{display:flex;align-items:center;gap:.375rem;min-width:0}
.plsql-badge{display:inline-flex;align-items:center;padding:.125rem .5rem;border:1px solid #e2e8f0;border-radius:.375rem;background:#f1f5f9;font-size:.6875rem;font-weight:400;color:#475569;cursor:help}
.sql-row-nums{display:flex;align-items:baseline;gap:.5rem;white-space:nowrap;flex-shrink:0}
.sql-total{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;color:#6b7280}
.sql-perexec{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.875rem;font-weight:700}
.sql-perexec.t-good{color:#16a34a}.sql-perexec.t-warn{color:#ca8a04}.sql-perexec.t-orange{color:#ea580c}.sql-perexec.t-crit{color:#dc2626}
.sql-text{margin:0;font-size:.75rem;color:#4b5563;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sql-meta{display:flex;align-items:center;gap:.75rem;margin-top:.25rem;font-size:.75rem;color:#6b7280}
.sql-legend{margin-top:.25rem;padding-top:.5rem;border-top:1px solid #f3f4f6}
.sql-legend-row{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;font-size:.6875rem;color:#6b7280}
.sql-legend-title{font-weight:500;color:#4b5563}
.sql-leg{display:inline-flex;align-items:center;gap:.35rem}
.sql-note{margin:.35rem 0 0;font-size:.6875rem;color:#9ca3af;font-style:italic;line-height:1.45}
.wait-block{margin-top:1rem;padding-top:1rem;border-top:1px solid #e2e8f0}.wait-list{display:flex;flex-direction:column;gap:.5rem}.wait-row{display:grid;grid-template-columns:96px 1fr 48px;gap:.75rem;align-items:center;font-size:.75rem}.wait-label{color:#374151;font-weight:500}.wait-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden}.wait-bar div{height:100%;border-radius:999px}.wait-val{text-align:right;color:var(--perf-muted);font-weight:600}

/* IO */
.cache-badge{display:inline-flex;align-items:center;padding:.125rem .5rem;border:1px solid;border-radius:.375rem;font-size:.75rem;font-weight:600;white-space:nowrap}
.cache-badge.t-slate{background:#f8fafc;border-color:#e2e8f0;color:#475569}
.cache-badge.t-green{background:#f0fdf4;border-color:#bbf7d0;color:#15803d}
.cache-badge.t-green-bright{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}
.cache-badge.t-yellow{background:#fefce8;border-color:#fef08a;color:#a16207}
.cache-badge.t-orange{background:#fff7ed;border-color:#fed7aa;color:#c2410c}
.cache-badge.t-red{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
.cache-hit-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.cache-hit-label{display:inline-flex;align-items:center;gap:.35rem;font-size:.875rem;font-weight:500;color:#374151;cursor:help}
.cache-info{color:#60a5fa;font-size:.8125rem}
.cache-hit-val{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700;font-size:1.125rem;color:#475569}
.cache-bar{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}
.cache-bar div{height:100%;border-radius:999px;transition:background-color .2s}
.cache-desc{margin:0;font-size:.75rem;color:#6b7280}
.cache-kv{display:flex;flex-direction:column;gap:.5rem;margin-top:.5rem;padding-top:.75rem;border-top:1px solid #e5e7eb}
.cache-kv-row{display:flex;align-items:center;justify-content:space-between;gap:1rem;font-size:.875rem}
.cache-kv-row>span{color:#6b7280}
.cache-kv-row>strong{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:500;color:#111827}
.cache-kv-label{display:inline-flex;align-items:center;gap:.35rem}
.cache-kv-row.accent>span,.cache-kv-row.accent>strong{color:#ea580c;font-weight:600}
.cache-kv-row.accent.green>span,.cache-kv-row.accent.green>strong{color:#16a34a}
.cache-kv-row.accent.yellow>span,.cache-kv-row.accent.yellow>strong{color:#ca8a04}
.cache-kv-row.accent.orange>span,.cache-kv-row.accent.orange>strong{color:#ea580c}
.cache-kv-row.accent.red>span,.cache-kv-row.accent.red>strong{color:#dc2626}
.cum-note{display:flex;align-items:center;gap:.35rem;margin:.25rem 0 0;font-size:.75rem;color:#9ca3af;font-style:italic}
.cache-interp{display:flex;gap:.5rem;align-items:flex-start;margin-top:.75rem;padding-top:.75rem;border-top:1px solid #e5e7eb;font-size:.875rem}
.cache-interp>i{margin-top:.125rem;flex-shrink:0}
.cache-interp-body{min-width:0}
.cache-interp-text{color:#374151;line-height:1.5}
.cache-interp-note{margin:.35rem 0 0;font-size:.75rem;color:#6b7280;line-height:1.45}
.cache-interp-note.blue{color:#2563eb}
.io-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}
.io-tile{padding:1rem;border-radius:.5rem;text-align:center;border:1px solid}
.io-tile.blue{background:linear-gradient(135deg,#eff6ff,#dbeafe);border-color:#bfdbfe}
.io-tile.green{background:linear-gradient(135deg,#f0fdf4,#dcfce7);border-color:#bbf7d0}
.io-tile.slate{background:linear-gradient(135deg,#f8fafc,#f1f5f9);border-color:#e2e8f0}
.io-tile>i{display:block;font-size:1.5rem;margin-bottom:.5rem}
.io-tile.blue>i{color:#2563eb}.io-tile.green>i{color:#16a34a}.io-tile.slate>i{color:#475569}
.io-tile .v{margin:0;font-size:1.25rem;font-weight:700}
.io-tile.blue .v{color:#2563eb}.io-tile.green .v{color:#16a34a}.io-tile.slate .v{color:#475569}
.io-tile .l{margin:.25rem 0 0;font-size:.75rem;color:#4b5563}
.ratio-box{margin-top:1rem;padding:1rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem}
.ratio-title{display:flex;align-items:center;gap:.5rem;margin:0 0 .5rem;font-size:.875rem;font-weight:500;color:#111827}
.ratio-title .pi-chart-bar{color:#475569}
.ratio-track{display:flex;height:12px;border-radius:999px;overflow:hidden;background:#f3f4f6}
.ratio-track .r-read{background:#3b82f6}
.ratio-track .r-write{background:#22c55e}
.ratio-legend2{display:flex;justify-content:space-between;margin-top:.5rem;font-size:.75rem}
.rl-read{color:#2563eb}.rl-write{color:#16a34a}
.seg-list2{display:flex;flex-direction:column;gap:.75rem}
.seg-card{padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;transition:box-shadow .15s}
.seg-card:hover{box-shadow:0 1px 3px rgba(0,0,0,.08)}
.seg-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.5rem}
.seg-card-id{min-width:0}
.seg-card-name{margin:0;font-size:.875rem;font-weight:500;color:#111827;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.seg-card-meta{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}
.seg-pill{display:inline-flex;align-items:center;padding:.125rem .5rem;border:1px solid #e5e7eb;border-radius:.375rem;background:#fff;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.75rem;font-weight:600;color:#374151;white-space:nowrap;flex-shrink:0}
.seg-track{display:flex;height:6px;border-radius:999px;overflow:hidden;background:#f3f4f6;margin-bottom:.5rem}
.seg-track .sr{background:#60a5fa}
.seg-track .sw{background:#4ade80}
.seg-legend{display:flex;gap:1rem;font-size:.75rem;color:#4b5563}
.seg-legend span{display:inline-flex;align-items:center;gap:.35rem}
.seg-dot{width:8px;height:8px;border-radius:2px;flex-shrink:0}
.seg-dot.rd{background:#60a5fa}.seg-dot.wr{background:#4ade80}
/* Help/Guide */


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

@media (max-width:1024px){.detail-layout{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}.detail-sidebar{position:static;height:auto;max-height:70vh}.detail-main{height:auto;min-height:0;overflow-y:auto}.db-header-top{grid-template-columns:1fr;justify-items:start}.db-top-center,.db-top-right{justify-content:flex-start}}
@media (max-width:768px){.detail-content{padding:1rem}.db-header-top,.db-header-bottom{padding-left:1rem;padding-right:1rem}.db-top-right{flex-wrap:wrap}.perf-kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.cpu-tiles,.io-tiles,.aas-tiles{grid-template-columns:1fr}.wait-row{grid-template-columns:88px 1fr 44px}.score-hover-card{left:auto;right:0;margin-left:0;width:min(320px,calc(100vw - 2rem))}.score-hover-card::before{left:auto;right:2rem}.perf-hero-head{flex-direction:column}.perf-hero-actions{justify-content:flex-start}.perf-hero-score{text-align:left}.perf-hero-score-label{justify-content:flex-start}.perf-hero-score-btn{text-align:left}.perf-score-hover-card{right:0;left:auto}}
@media (max-width:640px){.score-modal-head{padding:.75rem 1rem}.score-modal-head h2{font-size:1rem}.score-modal-badge-strip,.score-tabs,.score-modal-body,.score-modal-foot{padding-left:.75rem;padding-right:.75rem}.source-note{display:none}.scale-row{flex-direction:column;gap:.5rem}.d-top{flex-wrap:wrap}.perf-kpi-grid,.toc-grid{grid-template-columns:1fr}.db-name{font-size:1.25rem}.tab-btn{padding:.75rem .5rem;font-size:.8125rem}.hero-btn-text{display:none}}
@media (prefers-reduced-motion:reduce){.detail-main,.domain-nav,.tab-pane,.score-pane,.score-tab,.score-block-btn,.refresh-btn{scroll-behavior:auto;transition:none;animation:none}}
</style>
