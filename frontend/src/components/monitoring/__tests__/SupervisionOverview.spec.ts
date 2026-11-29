import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { LatestTargetState, TargetSummary } from '@/types/api'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key })
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { targetId: 't-1' }, query: { collected: '1' }, name: 'supervision-overview' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}))

// Fixtures are referenced lazily inside the mock functions so the hoisted
// factories never read them before module initialization completes.
vi.mock('@/services/api/endpoints/targets', () => ({
  getTarget: () => Promise.resolve(target)
}))

vi.mock('@/services/api/endpoints/monitoring', () => ({
  getLatestTargetState: vi.fn(() => Promise.resolve(latest)),
  collectTargetMonitoring: vi.fn(() => Promise.resolve({}))
}))

import { getLatestTargetState } from '@/services/api/endpoints/monitoring'
import SupervisionOverview from '@/components/monitoring/SupervisionOverview.vue'

const target = {
  id: 't-1',
  name: 'FREEPDB1',
  host: '127.0.0.1',
  port: 1521,
  service_name: 'freepdb1',
  username: 'dbsnmp',
  environment: undefined
} satisfies TargetSummary

const latest = {
  target_id: 't-1',
  score: 57,
  score_label: 'warning',
  last_checked_at: '2026-11-24T10:00:00Z',
  overview: {
    global_health: {
      global_score: 57,
      status: 'warning',
      verdict_bounded: true,
      verdict_bound_reasons: [{ view: 'backups', kind: 'critical', score: 36, cap_reason: null }],
      available_weight: 108,
      breakdown: []
    },
    executive: {
      posture: 'Attention',
      attention_points: [],
      recommended_actions: [],
      action_plan: { immediate: 1, priority: 0, surveillance: 0, optimization: 0, total: 1 }
    },
    domain_cards: [
      { name: 'Sauvegardes', view: 'backups', score: '36%', tone: 'bad', desc: 'Critique', icon: 'pi-save', route: 'supervision-backups', available: true }
    ],
    score_domains: [
      { name: 'Capacité', weight: 20, score: 100, tone: 'good', icon: 'pi-database', available: true },
      { name: 'Sauvegardes', weight: 20, score: 36, tone: 'bad', icon: 'pi-save', available: true },
      { name: 'Performance', weight: 15, score: 91, tone: 'good', icon: 'pi-gauge', available: true }
    ],
    score_info_domains: [
      { name: 'Licences', score: 42, note: 'Exposition informative', icon: 'pi-verified', available: true }
    ],
    tablespaces: [
      { tablespace_name: 'SYSTEM', used_pct: 97.38, free_gb: 0.01, autoextend: true }
    ],
    sessions: { total: 57, ACTIVE: 50, INACTIVE: 7, blocked: 0, available: true },
    alerts: { total: 3, window_hours: 24, critical: 1, warning: 1, info: 1, available: true },
    instance: { instance_name: 'FREE', status: 'OPEN', version: '23.0.0.0.0', uptime_str: '1h 2m', environment: undefined }
  }
} satisfies LatestTargetState

// Objective: exercise all four scoreSummary tones at their band boundaries
// (excellent >=80, good 60-79, warn 40-59, critical <40) with one fixture.
const allTonesLatest = {
  ...latest,
  overview: {
    ...latest.overview,
    score_domains: [
      { name: 'Excellent', weight: 1, score: 80, tone: 'excellent', icon: 'pi-check-circle', available: true },
      { name: 'Bon', weight: 1, score: 60, tone: 'good', icon: 'pi-info-circle', available: true },
      { name: 'Attention', weight: 1, score: 40, tone: 'warn', icon: 'pi-exclamation-triangle', available: true },
      { name: 'Critique', weight: 1, score: 39, tone: 'bad', icon: 'pi-times-circle', available: true }
    ]
  }
} satisfies LatestTargetState

// Objective: verify bounded-verdict reasons are displayed in the supplied
// critical-first order with their kind badge and score preserved verbatim.
const orderedReasonsLatest = {
  ...latest,
  overview: {
    ...latest.overview,
    domain_cards: [
      ...(latest.overview?.domain_cards ?? []),
      { name: 'Performance', view: 'performance', score: '55%', tone: 'warn', desc: 'Attention', icon: 'pi-gauge', route: 'supervision-performance', available: true }
    ],
    global_health: {
      ...(latest.overview?.global_health ?? {}),
      verdict_bounded: true,
      verdict_bound_reasons: [
        { view: 'backups', kind: 'critical', score: 36, cap_reason: null },
        { view: 'performance', kind: 'capped', score: 55, cap_reason: 'rpo_archivelog_critical' }
      ]
    }
  }
} satisfies LatestTargetState

const primeVueStubs = {
  Button: true,
  Message: true,
  Dialog: { template: '<div><slot /></div>' }
}

// Objective: stale 90-point excellent / 80-point good labels must never render.
const staleDemoValues = ['78%', '1700', '1800', '1050', '90-100%', '80–89', '≥90']

describe('SupervisionOverview', () => {
  it('renders live overview metrics and the corrected score scale without stale demo values', async () => {
    // Arrange — fixtures and API mocks are prepared at module scope.

    // Act
    const wrapper = mount(SupervisionOverview, { global: { stubs: primeVueStubs } })
    await flushPromises()
    const text = wrapper.text()

    // Assert
    expect(text).toContain('57%')
    expect(text).toContain('Attention')
    expect(text).toContain('Sauvegardes')
    expect(text).toContain('SYSTEM')
    expect(text).toContain('1 alerte critique sur les dernières 24h')
    expect(text).toContain('Inconnu')
    expect(text).toContain('80-100%')
    staleDemoValues.forEach((value) => expect(text).not.toContain(value))
  })

  it('renders the partial calculation example from the live score domains', async () => {
    // Arrange
    const wrapper = mount(SupervisionOverview, { global: { stubs: primeVueStubs } })
    await flushPromises()

    // Act
    const calculTab = wrapper.findAll('[role="tab"]').find((tab) => tab.text() === 'Calcul')
    expect(calculTab).toBeDefined()
    await calculTab?.trigger('click')

    // Assert
    expect(wrapper.text()).toContain('Exemple partiel sur 3 domaines')
  })

  it('renders accurate score-band labels in the hover tooltip', async () => {
    // Arrange
    const wrapper = mount(SupervisionOverview, { global: { stubs: primeVueStubs } })
    await flushPromises()

    // Act
    const repartText = wrapper.findAll('.hover-repart-row').map((row) => row.text()).join(' | ')

    // Assert
    expect(repartText).toContain('Domaines critiques (<40)')
    expect(repartText).toContain('Domaines en attention (40-59)')
    expect(repartText).toContain('Domaines bons (60-79)')
    expect(repartText).toContain('Domaines excellents (>=80)')
    expect(repartText).not.toContain('90-100%')
    expect(repartText).not.toContain('80–89')
    expect(repartText).not.toContain('≥90')
    expect(repartText).not.toMatch(/\bDomaines bons\b(?!\s*\()/)
    expect(repartText).not.toMatch(/\bDomaines excellents\b(?!\s*\()/)
  })

  it('renders a neutral verdict callout when the verdict is not bounded', async () => {
    // Arrange
    const unboundedLatest = {
      ...latest,
      overview: {
        ...latest.overview,
        global_health: {
          ...(latest.overview?.global_health ?? {}),
          verdict_bounded: false,
          verdict_bound_reasons: []
        }
      }
    } satisfies LatestTargetState
    vi.mocked(getLatestTargetState).mockResolvedValueOnce(unboundedLatest)

    // Act
    const wrapper = mount(SupervisionOverview, { global: { stubs: primeVueStubs } })
    await flushPromises()

    // Assert
    expect(wrapper.find('.score-callout.neutral').exists()).toBe(true)
    expect(wrapper.find('.score-callout.neutral').text()).toContain('Verdict non borné')
    expect(wrapper.find('.score-callout.warn').exists()).toBe(false)
  })

  it('renders corrected score scale and action tier headings', async () => {
    // Arrange
    const wrapper = mount(SupervisionOverview, { global: { stubs: primeVueStubs } })
    await flushPromises()

    // Act — the scale lives on the default overview tab, tiers on the Actions tab.
    const ranges = wrapper.findAll('.scale-row .range').map((el) => el.text())
    const badges = wrapper.findAll('.scale-row .scale-badge').map((el) => el.text())
    const actionsTab = wrapper.findAll('[role="tab"]').find((tab) => tab.text() === 'Actions')
    await actionsTab?.trigger('click')
    const tierHeadings = wrapper.findAll('.action-tier h4').map((el) => el.text())

    // Assert
    expect(ranges).toEqual(['80-100%', '60-79%', '40-59%', '0-39%'])
    expect(badges).toEqual(['Excellent', 'Bon', 'Attention', 'Critique'])
    expect(tierHeadings).toEqual([
      'Score Excellent (>=80)',
      'Score Bon (60-79)',
      'Score Attention (40-59)',
      'Score Critique (<40)'
    ])
    const text = wrapper.text()
    expect(text).not.toContain('90-100%')
    expect(text).not.toContain('80–89')
    expect(text).not.toContain('≥90')
  })

  it('classifies all four scoreSummary buckets with the corrected thresholds', async () => {
    // Arrange
    vi.mocked(getLatestTargetState).mockResolvedValueOnce(allTonesLatest)

    // Act
    const wrapper = mount(SupervisionOverview, { global: { stubs: primeVueStubs } })
    await flushPromises()
    const labels = wrapper.findAll('.hover-repart-row .left').map((row) => row.text())
    const values = wrapper.findAll('.hover-repart-row .val').map((el) => el.text())

    // Assert
    expect(labels[0]).toContain('Domaines critiques (<40)')
    expect(labels[1]).toContain('Domaines en attention (40-59)')
    expect(labels[2]).toContain('Domaines bons (60-79)')
    expect(labels[3]).toContain('Domaines excellents (>=80)')
    expect(values).toEqual(['1', '1', '1', '1'])
  })

  it('renders bounded-verdict tooltip text and preserves reason ordering', async () => {
    // Arrange
    vi.mocked(getLatestTargetState).mockResolvedValueOnce(orderedReasonsLatest)

    // Act
    const wrapper = mount(SupervisionOverview, { global: { stubs: primeVueStubs } })
    await flushPromises()
    const verdictTitle = wrapper.find('.hover-verdict-title').text()
    const verdictText = wrapper.find('.hover-verdict-text').text()
    const calloutText = wrapper.find('.score-callout.warn').text()
    const reasonItems = wrapper.findAll('.callout-list li').map((li) => li.text())

    // Assert
    expect(verdictTitle).toContain('Verdict borné à Attention')
    expect(verdictTitle).toContain('Domaine(s) : Sauvegardes, Performance')
    expect(verdictText).toContain('Le score chiffré reste la mesure exacte')
    expect(verdictText).toContain('Le verdict global est limité à Attention')
    expect(calloutText).toContain('Le nombre affiché reste la moyenne pondérée réelle')
    expect(reasonItems).toHaveLength(2)
    expect(reasonItems[0]).toContain('Sauvegardes')
    expect(reasonItems[0]).toContain('Critique')
    expect(reasonItems[0]).toContain('(36%)')
    expect(reasonItems[1]).toContain('Performance')
    expect(reasonItems[1]).toContain('Plafonné')
    expect(reasonItems[1]).toContain('(55%)')
  })
})
