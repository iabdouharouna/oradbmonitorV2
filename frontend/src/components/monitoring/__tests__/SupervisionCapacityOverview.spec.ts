import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SupervisionCapacityOverview from '../SupervisionCapacityOverview.vue'
import { mbLabel, n, type TspaceRow } from '@/utils/capacityFormat'

// Synthetic rows mirroring the maquette capture (03_supervision_view.htm):
// SYSTEM/SYSAUX monitored, TEMP temporary, UNDOTBS1/USERS healthy.
const rows: TspaceRow[] = [
  { name: 'SYSTEM', type: 'Système', pct: 99.21, size_mb: 370, used_mb: 367.1, free_mb: 2.9, auto: 'YES', state: 'crit' },
  { name: 'SYSAUX', type: 'Système', pct: 87.29, size_mb: 960, used_mb: 838, free_mb: 122, auto: 'YES', state: 'watch' },
  { name: 'TEMP', type: 'Temporaire', pct: 99.72, size_mb: 17492, used_mb: 17443, free_mb: 49, auto: 'YES', state: 'crit' },
  { name: 'UNDOTBS1', type: 'Système', pct: 16.4, size_mb: 210, used_mb: 34.4, free_mb: 175.6, auto: 'YES', state: 'ok' },
  { name: 'USERS', type: 'Utilisateur', pct: 0, size_mb: 170, used_mb: 0, free_mb: 170, auto: 'YES', state: 'ok' }
]

type PaneProps = {
  hasReal: boolean
  summary: { total: number; used: number; free: number; pct: number }
  tablespaces: TspaceRow[]
  monCount: number
}

function mountPane(overrides: Partial<PaneProps> = {}) {
  const props: PaneProps = {
    hasReal: overrides.hasReal ?? true,
    summary: overrides.summary ?? { total: 19202, used: 1300, free: 17902, pct: 6.8 },
    tablespaces: overrides.tablespaces ?? rows,
    monCount: overrides.monCount ?? 2
  }
  return mount(SupervisionCapacityOverview, { props })
}

describe('SupervisionCapacityOverview', () => {
  it('renders the monitoring alert with the maquette wording', async () => {
    const wrapper = mountPane()
    await flushPromises()

    const alert = wrapper.find('.alert.warn')
    expect(alert.exists()).toBe(true)
    expect(alert.text()).toContain('Tablespaces à surveiller')
    expect(alert.text()).toContain('2 tablespace(s) en usage élevé')
    expect(alert.text()).toContain('Surveillance recommandée.')
    expect(wrapper.find('.alert.ok').exists()).toBe(false)
  })

  it('falls back to the healthy alert when nothing is monitored', async () => {
    const wrapper = mountPane({ monCount: 0 })
    await flushPromises()

    expect(wrapper.find('.alert.warn').exists()).toBe(false)
    expect(wrapper.find('.alert.ok').text()).toContain('Capacité globale saine')
  })

  it('renders the Distribution card with the Top 10 pill, bars and 5-state legend', async () => {
    const wrapper = mountPane()
    await flushPromises()

    expect(wrapper.find('.card-head.row h3').text()).toBe("Distribution de l'utilisation de l'espace")
    expect(wrapper.find('.pill').text()).toBe('Top 10')
    expect(wrapper.findAll('.dist-col')).toHaveLength(5)
    expect(wrapper.findAll('.dist-bar')).toHaveLength(5)
    // Bars are ordered by descending usage, exactly like the maquette chart.
    expect(wrapper.findAll('.dist-labels span').map((el) => el.text())).toEqual([
      'TEMP',
      'SYSTEM',
      'SYSAUX',
      'UNDOTBS1',
      'USERS'
    ])
    const legend = wrapper.findAll('.dist-lg').map((el) => el.text())
    expect(legend).toHaveLength(5)
    expect(legend[0]).toContain('TEMP (Temporaire)')
    expect(legend[1]).toContain('Action immédiate (urgence réelle)')
    expect(legend[2]).toContain('Surveillance (avec autoextend)')
    expect(legend[3]).toContain('Attention')
    expect(legend[4]).toContain('Normal')
  })

  it('splits the tablespaces into the three maquette blocks', async () => {
    const wrapper = mountPane()
    await flushPromises()

    expect(wrapper.find('#critical-tablespaces').exists()).toBe(true)
    expect(wrapper.find('#critical-tablespaces .sec-head').text()).toContain('État des tablespaces')
    const heads = wrapper.findAll('.blk-head').map((el) => el.text())
    expect(heads).toHaveLength(3)
    expect(heads[0]).toContain('Tablespaces à surveiller (autoextend actif)')
    expect(heads[0]).toContain('(2)')
    expect(heads[1]).toContain('Tablespaces Temporaires')
    expect(heads[1]).toContain('(1)')
    expect(heads[2]).toContain('Autres tablespaces')
    expect(heads[2]).toContain('(2)')
    expect(wrapper.find('#autoextend-section').exists()).toBe(true)
    expect(wrapper.findAll('.ts-wrap')).toHaveLength(5)
    expect(wrapper.findAll('.ts-name').map((el) => el.text())).toEqual([
      'SYSTEM',
      'SYSAUX',
      'TEMP',
      'UNDOTBS1',
      'USERS'
    ])
  })

  it('colours every card from its tablespace class (maquette legend)', async () => {
    const wrapper = mountPane()
    await flushPromises()

    const tones = wrapper
      .findAll('.ts-card')
      .map((card) => card.classes().find((cls) => cls.startsWith('t-')))
    expect(tones).toEqual(['t-orange', 't-orange', 't-blue', 't-green', 't-green'])
  })

  it('shows the usage and size figures on every card', async () => {
    const wrapper = mountPane()
    await flushPromises()

    const figures = wrapper.findAll('.ts-figs').map((el) => el.text())
    expect(figures).toHaveLength(5)
    expect(figures[0]).toContain(`${n(99.21, 2)}% utilisés`)
    expect(figures[0]).toContain(mbLabel(370))
    expect(figures[2]).toContain(`${n(99.72, 2)}% utilisés`)
    expect(figures[2]).toContain(mbLabel(17492))
    expect(wrapper.findAll('[role="progressbar"]')).toHaveLength(5)
  })

  it('emits select when a tablespace card is activated', async () => {
    const wrapper = mountPane()
    await flushPromises()

    await wrapper.findAll('.ts-wrap')[0].trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(1)
    expect(wrapper.emitted('select')![0]).toEqual([rows[0]])

    await wrapper.findAll('.ts-wrap')[1].trigger('keydown.enter')
    expect(wrapper.emitted('select')).toHaveLength(2)
    expect(wrapper.emitted('select')![1]).toEqual([rows[1]])
  })

  it('falls back to empty states when no data was collected', async () => {
    const wrapper = mountPane({ hasReal: false, tablespaces: [], monCount: 0 })
    await flushPromises()

    expect(wrapper.find('.alert').exists()).toBe(false)
    expect(wrapper.text()).toContain('Aucune donnée collectée.')
    expect(wrapper.text()).toContain('Aucun tablespace en surveillance.')
    expect(wrapper.findAll('.ts-wrap')).toHaveLength(0)
    // The scroll anchor used by the hero KPI must always exist.
    expect(wrapper.find('#autoextend-section').exists()).toBe(true)
  })
})
