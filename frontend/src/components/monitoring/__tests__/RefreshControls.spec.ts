import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RefreshControls from '@/components/monitoring/RefreshControls.vue'
import { setRefreshMode } from '@/composables/useRefreshMode'

function mountControls(props: { lastCheck?: string | null; refreshing?: boolean } = {}) {
  return mount(RefreshControls, {
    props: { lastCheck: props.lastCheck ?? null, refreshing: props.refreshing ?? false }
  })
}

describe('RefreshControls', () => {
  beforeEach(() => {
    window.localStorage.clear()
    setRefreshMode('manual')
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the freshness line and the Deynao mode trigger', async () => {
    const wrapper = mountControls({ lastCheck: null })
    expect(wrapper.text()).toContain('—')
    expect(wrapper.text()).toContain('Actualisation : Manuel')

    const recent = new Date(Date.now() - 5_000).toISOString()
    const wrapper2 = mountControls({ lastCheck: recent })
    expect(wrapper2.text()).toContain('Actualisé il y a')
  })

  it('opens the menu with the 4 Deynao modes and persists the selection', async () => {
    const wrapper = mountControls()
    const trigger = wrapper.get('button.mode-trigger')
    expect(trigger.attributes('aria-expanded')).toBe('false')

    await trigger.trigger('click')
    expect(trigger.attributes('aria-expanded')).toBe('true')
    const items = wrapper.findAll('button.mode-item')
    expect(items.map((i) => i.text())).toEqual(['Manuel', '30 s', '1 min', '5 min'])

    await items[2].trigger('click') // 1 min
    expect(wrapper.text()).toContain('Actualisation : 1 min')
    expect(wrapper.find('button.mode-trigger').attributes('aria-expanded')).toBe('false')
    expect(window.localStorage.getItem('supervision_refresh_mode')).toBe('1min')
    // Coche orange sur l'option sélectionnée (menu rouvert pour l'inspection).
    await wrapper.get('button.mode-trigger').trigger('click')
    const reopened = wrapper.findAll('button.mode-item')
    expect(reopened[2].find('i').classes()).toContain('on')
    expect(reopened[0].find('i').classes()).not.toContain('on')
  })

  it('auto-refreshes every 30 s in 30s mode and skips while refreshing', async () => {
    vi.useFakeTimers()
    setRefreshMode('30s')
    const wrapper = mountControls()

    vi.advanceTimersByTime(30_000)
    expect(wrapper.emitted('refresh')).toHaveLength(1)

    vi.advanceTimersByTime(30_000)
    expect(wrapper.emitted('refresh')).toHaveLength(2)

    // Aucun enchevêtrement : pendant un refresh en cours, le timer saute.
    await wrapper.setProps({ refreshing: true })
    vi.advanceTimersByTime(30_000)
    expect(wrapper.emitted('refresh')).toHaveLength(2)
  })

  it('does not auto-refresh in Manuel mode', async () => {
    vi.useFakeTimers()
    const wrapper = mountControls()
    vi.advanceTimersByTime(600_000)
    expect(wrapper.emitted('refresh')).toBeUndefined()
  })

  it('emits refresh from the manual button', async () => {
    const wrapper = mountControls()
    await wrapper.get('button.refresh-btn').trigger('click')
    expect(wrapper.emitted('refresh')).toHaveLength(1)
  })
})
