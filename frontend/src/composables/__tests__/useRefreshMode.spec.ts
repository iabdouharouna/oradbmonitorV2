import { beforeEach, describe, expect, it, vi } from 'vitest'

// Chaque import après resetModules recrée l'état singleton à partir du localStorage.
async function freshModule() {
  vi.resetModules()
  return import('@/composables/useRefreshMode')
}

describe('useRefreshMode', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.resetModules()
  })

  it('defaults to Manuel when nothing is stored', async () => {
    const m = await freshModule()
    expect(m.refreshMode.value).toBe('manual')
    expect(m.refreshModeLabel.value).toBe('Manuel')
    expect(m.refreshIntervalMs.value).toBeNull()
  })

  it('persists the mode under the Deynao key and maps labels/intervals', async () => {
    const m = await freshModule()

    m.setRefreshMode('30s')
    expect(window.localStorage.getItem('supervision_refresh_mode')).toBe('30s')
    expect(m.refreshModeLabel.value).toBe('30 s')
    expect(m.refreshIntervalMs.value).toBe(30_000)

    m.setRefreshMode('1min')
    expect(m.refreshModeLabel.value).toBe('1 min')
    expect(m.refreshIntervalMs.value).toBe(60_000)

    m.setRefreshMode('5min')
    expect(m.refreshModeLabel.value).toBe('5 min')
    expect(m.refreshIntervalMs.value).toBe(300_000)

    m.setRefreshMode('manual')
    expect(m.refreshIntervalMs.value).toBeNull()
  })

  it('restores a previously stored mode on load', async () => {
    window.localStorage.setItem('supervision_refresh_mode', '5min')
    const m = await freshModule()
    expect(m.refreshMode.value).toBe('5min')
    expect(m.refreshModeLabel.value).toBe('5 min')
  })

  it('falls back to manual on invalid stored values', async () => {
    window.localStorage.setItem('supervision_refresh_mode', 'bogus')
    const m = await freshModule()
    expect(m.refreshMode.value).toBe('manual')
  })

  it('formatAge follows the Deynao PCe rules (s / min / h)', async () => {
    const m = await freshModule()
    const now = Date.parse('2026-11-29T12:00:00Z')
    expect(m.formatAge(null, now)).toBeNull()
    expect(m.formatAge('', now)).toBeNull()
    expect(m.formatAge('not-a-date', now)).toBeNull()
    expect(m.formatAge(new Date(now - 5_000), now)).toBe('5s')
    expect(m.formatAge(new Date(now - 125_000), now)).toBe('2 min')
    expect(m.formatAge(new Date(now - 3 * 3_600_000), now)).toBe('3h')
  })
})
