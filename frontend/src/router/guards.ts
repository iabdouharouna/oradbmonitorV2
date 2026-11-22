import type { NavigationGuardNext, RouteLocationNormalized } from 'vue-router'

import { useAuthStore } from '@/stores/auth'

export async function authGuard(
  to: RouteLocationNormalized
): Promise<true | { name: 'login'; query?: Record<string, string> } | { name: 'supervision' }> {
  const auth = useAuthStore()
  await auth.bootstrap()

  const isPublic = Boolean(to.meta.public)
  const isAuthenticated = auth.isAuthenticated.value

  if (isPublic) {
    if (to.name === 'login' && isAuthenticated) {
      return { name: 'supervision' }
    }
    return true
  }

  if (!isAuthenticated) {
    const query: Record<string, string> = {}
    if (to.fullPath && to.fullPath !== '/' && to.name !== 'login') {
      query.redirect = to.fullPath
    }
    if (auth.state.sessionExpired) {
      query.reason = 'session_expired'
    }
    if (Object.keys(query).length > 0) {
      return { name: 'login', query }
    }
    return { name: 'login' }
  }

  return true
}

// Helper for manual usage in tests or non-router contexts.
export async function runAuthGuard(
  to: RouteLocationNormalized,
  next: NavigationGuardNext
): Promise<void> {
  const result = await authGuard(to)
  if (result === true) {
    next()
    return
  }
  next(result)
}
