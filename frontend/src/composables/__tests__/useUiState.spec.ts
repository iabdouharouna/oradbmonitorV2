import { describe, expect, it } from 'vitest'

import { useUiState } from '@/composables/useUiState'

describe('useUiState', () => {
  it('starts idle by default and transitions loading -> success', async () => {
    const ui = useUiState()
    expect(ui.isIdle.value).toBe(true)

    await ui.run(async () => ['item'])
    expect(ui.isSuccess.value).toBe(true)
    expect(ui.errorMessage.value).toBeNull()
  })

  it('sets empty when task returns empty array', async () => {
    const ui = useUiState()
    await ui.run(async () => [])
    expect(ui.isEmpty.value).toBe(true)
  })

  it('captures errors and sets error state', async () => {
    const ui = useUiState()
    await expect(
      ui.run(async () => {
        throw new Error('boom')
      })
    ).rejects.toThrow('boom')
    expect(ui.isError.value).toBe(true)
    expect(ui.errorMessage.value).toBe('boom')
  })

  it('resolveFromData marks empty for null/empty arrays by default', () => {
    const ui = useUiState()
    ui.resolveFromData([])
    expect(ui.isEmpty.value).toBe(true)
    ui.resolveFromData(null)
    expect(ui.isEmpty.value).toBe(true)
  })
})
