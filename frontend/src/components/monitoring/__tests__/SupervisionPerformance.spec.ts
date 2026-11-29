import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LatestTargetState, SupervisionPerformanceData, TargetSummary } from '@/types/api'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key })
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { targetId: 't-1' }, query: { collected: '1' }, name: 'supervision-performance' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}))

vi.mock('@/composables/useSupervisionDetail', () => ({
  supervisionNavItems: [
    { id: 'overview', icon: 'pi-home', label: "Vue d'ensemble", route: 'supervision-overview' },
    { id: 'performance', icon: 'pi-gauge', label: 'Performance', route: 'supervision-performance' },
    { id: 'capacite', icon: 'pi-chart-pie', label: 'Capacité', route: 'supervision-capacity' }
  ]
}))

vi.mock('@/services/api/endpoints/targets', () => ({
  getTarget: vi.fn()
}))

vi.mock('@/services/api/endpoints/monitoring', () => ({
  getLatestTargetState: vi.fn(),
  collectTargetMonitoring: vi.fn()
}))

import { getTarget } from '@/services/api/endpoints/targets'
import { getLatestTargetState, collectTargetMonitoring } from '@/services/api/endpoints/monitoring'
import SupervisionPerformance from '@/components/monitoring/SupervisionPerformance.vue'

const target: TargetSummary = {
  id: 't-1',
  name: 'FREEPDB1',
  host: '127.0.0.1',
  port: 1521,
  service_name: 'freepdb1',
  username: 'dbsnmp',
  environment: undefined
}

function makePerformanceData(): SupervisionPerformanceData {
  return {
    memory: {
      sga: {
        current_mb: 1529.12,
        used_mb: 1455.31,
        free_mb: 73.81,
        used_pct: 95.17,
        free_pct: 4.83,
        total_formatted: { value: 1.5, unit: 'GB', formatted: '1.5 GB', raw_mb: 1529.12 },
        used_formatted: { value: 1.4, unit: 'GB', formatted: '1.4 GB', raw_mb: 1455.31 },
        free_formatted: { value: 73.8, unit: 'MB', formatted: '73.8 MB', raw_mb: 73.81 },
        summary_text: '1.4 GB / 1.5 GB (Libre: 73.8 MB)',
        occupation_label: 'Occupation interne de la SGA (hors mémoire libre)',
        usage_label: 'Occupation: 95.17% • Libre: 4.83%',
        target_mb: 0,
        memory_target_mb: 0,
        effective_target_mb: 0,
        target_formatted: { value: 0, unit: 'MB', formatted: '0.0 MB', raw_mb: 0 },
        memory_target_formatted: { value: 0, unit: 'MB', formatted: '0.0 MB', raw_mb: 0 },
        effective_target_formatted: { value: 0, unit: 'MB', formatted: '0.0 MB', raw_mb: 0 },
        max_mb: 1536,
        max_formatted: { value: 1.5, unit: 'GB', formatted: '1.5 GB', raw_mb: 1536 },
        alert_level: 'critical',
        alert_message: 'Mémoire SGA critique: très peu de mémoire libre disponible',
        data_available: true,
        total_source: 'SUM(v$sga.bytes)',
        free_source: 'SUM(v$sgastat.free memory)',
        components_source: 'v$sga_dynamic_components (runtime)',
        calculation_note: 'Total alloué (runtime) - Libre (interne) = Occupation interne',
        warning: true,
        source: 'SUM(v$sga.bytes) + SUM(v$sgastat.free memory)'
      },
      pga: {
        allocated_mb: 10.01,
        in_use_mb: 8.48,
        target_mb: 512,
        used_pct: 2,
        data_available: true,
        calculation_method: 'comprehensive metrics',
        limit_mb: 2048,
        limit_formatted: { value: 2, unit: 'GB', formatted: '2.0 GB', raw_mb: 2048 },
        has_limit: true,
        max_allocated_mb: 120.12,
        freeable_mb: 0.75,
        over_allocation_count: 0,
        cache_hit_pct: 100,
        allocated_formatted: { value: 10, unit: 'MB', formatted: '10.0 MB', raw_mb: 10.01 },
        target_formatted: { value: 512, unit: 'MB', formatted: '512 MB', raw_mb: 512 },
        in_use_formatted: { value: 8.5, unit: 'MB', formatted: '8.5 MB', raw_mb: 8.48 },
        freeable_formatted: { value: 0.8, unit: 'MB', formatted: '0.8 MB', raw_mb: 0.75 },
        max_allocated_formatted: { value: 120.1, unit: 'MB', formatted: '120.1 MB', raw_mb: 120.12 },
        summary_text: '10.0 MB / 512 MB (Marge: 502 MB)',
        occupation_label: 'Utilisation PGA',
        usage_label: 'Allocation: 2.0% de la cible • Réellement utilisé: 84.7% • Limite: 0.5%',
        alert_level: 'normal',
        alert_message: 'Utilisation PGA normale',
        workarea: { optimal_count: 20175, onepass_count: 0, multipass_count: 0, optimal_pct: 100 },
        advisory: { current: { target_mb: 512, hit_pct: 100, overalloc_count: 0 } },
        recommendations: []
      },
      components: [],
      data_available: true
    },
    sessions: {
      current: {
        total: 12,
        active: 3,
        inactive: 8,
        truly_active: 3,
        waiting: 1,
        max_sessions: 322,
        usage_pct: 3.73,
        monitoring_excluded: 2,
        filter_fallback: false,
        data_available: true
      },
      by_type: {},
      top_consumers: [],
      data_available: true
    },
    cpu: {
      usage: {
        host_cpu_pct: null,
        cpu_usage_per_sec: null,
        response_time_ms: null,
        db_cpu_ratio: 1.89,
        db_wait_ratio: 98.11,
        no_db_time: false,
        data_available: true,
        source: 'v$sys_time_model',
        client_mode: true,
        detection_method: null,
        oracle_hostname: null,
        local_hostname: null
      },
      top_sql: [
        {
          sql_id: 'abc123xyz',
          sql_text: 'SELECT * FROM orders WHERE id = :1',
          schema: 'APP',
          executions: 42,
          cpu_seconds: 12.5,
          elapsed_seconds: 15.2
        }
      ],
      advanced_metrics: {
        aas: 0.7,
        cpu_count: 2,
        aas_ratio: 0.35,
        db_time_per_sec: null,
        uptime_seconds: 1574,
        data_available: true
      },
      wait_classes: {
        breakdown: [
          { class: 'User I/O', time_seconds: 3.21, waits: 120, pct: 56.81 },
          { class: 'Commit', time_seconds: 1.1, waits: 30, pct: 19.47 }
        ],
        total_wait_time_sec: 5.65,
        data_available: true
      },
      top_sessions: { sessions: [], data_available: false },
      data_available: true
    },
    io: {
      stats: {
        physical_reads: null,
        physical_writes: null,
        logical_reads: null,
        cache_hit_ratio: 95.79,
        data_available: true
      },
      top_segments: [],
      data_available: true
    },
    cache: {
      buffer_cache: { hit_ratio: 95.79, status: 'excellent', logical_reads: null, physical_reads: null },
      library_cache: { hit_ratio: 93.76, status: 'suboptimal', pins: null, hits: null, reloads: null },
      data_available: true
    },
    performance_metrics: {
      transactions_per_sec: 0,
      executions_per_sec: 0,
      commits_per_sec: 0,
      rollbacks_per_sec: 0,
      avg_active_sessions: 0.7,
      db_time_per_sec: null,
      data_available: true
    },
    recommendations: [],
    health_indicators: {
      performance_score: 91,
      data_quality: 'complete',
      score_computed_at: 1795508859.720292,
      performance_breakdown: {
        reactivity: { score: null, available: false, status: 'unknown', metrics: {} },
        memory: { score: null, available: false, status: 'unknown', metrics: {} },
        io: { score: null, available: false, status: 'unknown', metrics: {} },
        sql: { score: null, available: false, status: 'unknown', metrics: {} },
        contention: { score: null, available: false, status: 'unknown', metrics: {} }
      },
      performance_pedagogy: {
        title: 'Performance',
        title_en: 'Performance',
        description: 'desc',
        description_en: 'desc',
        score_note: 'note',
        score_note_en: 'note',
        breakdown_note: 'breakdown',
        breakdown_note_en: 'breakdown'
      }
    },
    verdict_capped_attention: false,
    verdict_cap_reason: null,
    verdict_cap_components: [],
    coverage: {
      sources_total: 5,
      sources_available: 5,
      sources_unavailable: [],
      unavailable_reasons: {},
      coverage_state: 'full'
    }
  }
}

function mockApi(performanceData: SupervisionPerformanceData | null) {
  const latestState: LatestTargetState = {
    target_id: 't-1',
    score: 91,
    score_label: 'excellent',
    last_checked_at: '2026-11-24T10:00:00Z',
    performance: performanceData
  }
  vi.mocked(getTarget).mockResolvedValue(target)
  vi.mocked(getLatestTargetState).mockResolvedValue(latestState)
  vi.mocked(collectTargetMonitoring).mockResolvedValue({} as never)
}

const globalStubs = {
  Button: true,
  Message: true,
  Dialog: { props: ['visible'], template: '<div v-if="visible"><slot /></div>' }
}

// Legacy demo literals that must never appear in the live performance view.
const legacyDemoLiterals = ['78%', '1700', '1800', '1050', '99', '82', '97']

async function openTab(wrapper: VueWrapper, label: string): Promise<string> {
  const button = wrapper.findAll('button.tab-btn').find((candidate) => candidate.text() === label)
  expect(button).toBeDefined()
  await button!.trigger('click')
  await flushPromises()
  return wrapper.text()
}

describe('SupervisionPerformance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders derived SGA, PGA, AAS, wait classes, top SQL and cache values from latest.performance', async () => {
    // Arrange
    mockApi(makePerformanceData())

    // Act
    const wrapper = mount(SupervisionPerformance, { global: { stubs: globalStubs } })
    await flushPromises()
    const overviewText = wrapper.text()

    // Assert - overview KPIs
    expect(overviewText).toContain('95.17%')
    expect(overviewText).toContain('1.4 GB / 1.5 GB (Libre: 73.8 MB)')
    expect(overviewText).toContain('0.7')
    expect(overviewText).toContain('1.89%')
    expect(overviewText).toContain('95.79%')

    // Assert - SGA/PGA detail tab
    const memoryText = await openTab(wrapper, 'Mémoire')
    expect(memoryText).toContain('512 MB')
    expect(memoryText).toContain('10.0 MB')

    // Assert - wait classes and top SQL tab
    const cpuText = await openTab(wrapper, 'CPU')
    expect(cpuText).toContain('98.11%')
    expect(cpuText).toContain('User I/O')
    expect(cpuText).toContain('56.81%')
    expect(cpuText).toContain('abc123xyz')
    expect(cpuText).toContain('APP')

    // Assert - cache status tab
    const ioText = await openTab(wrapper, 'I/O & Cache')
    expect(ioText).toContain('Buffer Cache')
    expect(ioText).toContain('Library Cache')
    expect(ioText).toContain('93.76%')

    // Assert - no legacy demo literals
    const allText = `${overviewText}${memoryText}${cpuText}${ioText}`
    legacyDemoLiterals.forEach((value) => expect(allText).not.toContain(value))
  })

  it('opens the performance score dialog when clicking « Score de performance »', async () => {
    // Arrange
    mockApi(makePerformanceData())

    // Act
    const wrapper = mount(SupervisionPerformance, { global: { stubs: globalStubs } })
    await flushPromises()
    expect(wrapper.text()).not.toContain('Comprendre le Score de Performance')

    await wrapper.get('.perf-hero-score-btn').trigger('click')
    await flushPromises()

    // Assert
    expect(wrapper.text()).toContain('Comprendre le Score de Performance')
    expect(wrapper.get('.perf-hero-score-btn').attributes('aria-expanded')).toBe('true')
  })

  it('renders explicit unavailable markers when latest.performance is null', async () => {
    // Arrange
    mockApi(null)

    // Act
    const wrapper = mount(SupervisionPerformance, { global: { stubs: globalStubs } })
    await flushPromises()
    const text = wrapper.text()

    // Assert
    expect(text).toContain('Indisponible')
    expect(text).toContain('—')
    legacyDemoLiterals.forEach((value) => expect(text).not.toContain(value))
  })

  it('renders explicit unavailable markers when performanceData sections are unavailable', async () => {
    // Arrange
    const data = makePerformanceData()
    data.memory.sga.data_available = false
    data.memory.pga.data_available = false
    data.cpu.usage.data_available = false
    data.cpu.advanced_metrics.data_available = false
    data.cpu.wait_classes.data_available = false
    data.cpu.wait_classes.breakdown = []
    data.cpu.top_sql = []
    data.cache.data_available = false
    data.io.stats.data_available = false
    data.performance_metrics.data_available = false
    data.sessions.current.data_available = false
    mockApi(data)

    // Act
    const wrapper = mount(SupervisionPerformance, { global: { stubs: globalStubs } })
    await flushPromises()
    const overviewText = wrapper.text()
    const cpuText = await openTab(wrapper, 'CPU')

    // Assert - explicit unavailable markers, no fabricated values
    expect(overviewText).toContain('Indisponible')
    expect(overviewText).toContain('—')
    // Wait classes live inside the advanced block (Deynao couples both sources).
    expect(cpuText).toContain('Les métriques avancées ne sont pas disponibles pour cette collecte.')
    expect(cpuText).toContain('Aucune donnée CPU disponible')
    expect(cpuText).not.toContain('abc123xyz')
    expect(cpuText).not.toContain('User I/O')
    const allText = `${overviewText}${cpuText}`
    legacyDemoLiterals.forEach((value) => expect(allText).not.toContain(value))
  })
})
