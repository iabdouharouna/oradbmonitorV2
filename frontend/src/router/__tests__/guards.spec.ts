import { beforeEach, describe, expect, it, vi } from 'vitest'

const authMock = vi.hoisted(() => {
  return {
    bootstrap: vi.fn(async () => undefined),
    isAuthenticated: { value: false },
    state: { sessionExpired: false },
  }
})

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authMock,
}))

import { authGuard } from '@/router/guards'

function route(overrides: Record<string, any> = {}) {
  return {
    name: 'supervision',
    path: '/supervision',
    fullPath: '/supervision',
    meta: { requiresAuth: true },
    params: {},
    query: {},
    hash: '',
    matched: [],
    redirectedFrom: undefined,
    ...overrides,
  } as any
}

describe('authGuard', () => {
  beforeEach(() => {
    authMock.bootstrap.mockClear()
    authMock.isAuthenticated.value = false
    authMock.state.sessionExpired = false
  })

  it('redirects unauthenticated protected route to login with redirect', async () => {
    const result = await authGuard(route({ fullPath: '/alerts-history', name: 'alerts-history' }))
    expect(authMock.bootstrap).toHaveBeenCalled()
    expect(result).toEqual({ name: 'login', query: { redirect: '/alerts-history' } })
  })

  it('adds session_expired reason when flagged', async () => {
    authMock.state.sessionExpired = true
    const result = await authGuard(route({ fullPath: '/supervision' }))
    expect(result).toEqual({ name: 'login', query: { redirect: '/supervision', reason: 'session_expired' } })
  })

  it('allows authenticated protected route', async () => {
    authMock.isAuthenticated.value = true
    const result = await authGuard(route())
    expect(result).toBe(true)
  })

  it('redirects authenticated user away from login', async () => {
    authMock.isAuthenticated.value = true
    const result = await authGuard(route({ name: 'login', fullPath: '/login', meta: { public: true } }))
    expect(result).toEqual({ name: 'supervision' })
  })
})
