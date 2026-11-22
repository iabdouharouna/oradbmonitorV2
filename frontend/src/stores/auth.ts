import { computed, reactive } from 'vue'

import { login as loginRequest, logout as logoutRequest, getCurrentUser } from '@/services/api/endpoints/auth'
import { setApiAccessToken, setUnauthorizedHandler } from '@/services/api/http'
import type { AuthUser, LoginRequest, LoginResponse } from '@/types/api'

const TOKEN_STORAGE_KEY = 'oradbmon.auth.token'

interface AuthState {
  token: string | null
  user: AuthUser | null
  initialized: boolean
  loading: boolean
  error: string | null
  sessionExpired: boolean
}

const state = reactive<AuthState>({
  token: null,
  user: null,
  initialized: false,
  loading: false,
  error: null,
  sessionExpired: false
})

let bootstrapPromise: Promise<void> | null = null
let unauthorizedHookInstalled = false

function persistToken(token: string | null): void {
  if (typeof window === 'undefined') return
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors (private mode/restrictions). In-memory auth still works.
  }
}

function readPersistedToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

function setToken(token: string | null): void {
  state.token = token
  setApiAccessToken(token)
  persistToken(token)
}

function clearAuthState(options?: { sessionExpired?: boolean; error?: string | null }): void {
  state.user = null
  state.sessionExpired = Boolean(options?.sessionExpired)
  state.error = options?.error ?? null
  setToken(null)
}

async function bootstrap(): Promise<void> {
  if (state.initialized) return
  if (bootstrapPromise) return bootstrapPromise

  bootstrapPromise = (async () => {
    const token = readPersistedToken()
    if (!token) {
      setToken(null)
      state.initialized = true
      return
    }

    setToken(token)
    try {
      state.user = await getCurrentUser()
      state.sessionExpired = false
      state.error = null
    } catch {
      clearAuthState({ sessionExpired: true })
    } finally {
      state.initialized = true
    }
  })()

  try {
    await bootstrapPromise
  } finally {
    bootstrapPromise = null
  }
}

async function login(payload: LoginRequest): Promise<LoginResponse> {
  state.loading = true
  state.error = null
  state.sessionExpired = false
  try {
    const response = await loginRequest(payload)
    setToken(response.access_token)
    state.user = (response.user ?? (await getCurrentUser())) as AuthUser
    state.initialized = true
    return response
  } catch (error) {
    clearAuthState({ sessionExpired: false })
    state.initialized = true
    throw error
  } finally {
    state.loading = false
  }
}

async function logout(options?: { remote?: boolean }): Promise<void> {
  const shouldRemote = options?.remote ?? true
  if (shouldRemote && state.token) {
    try {
      await logoutRequest()
    } catch {
      // Ignore remote logout errors and clear local session regardless.
    }
  }
  clearAuthState({ sessionExpired: false, error: null })
  state.initialized = true
}

function installUnauthorizedHook(): void {
  if (unauthorizedHookInstalled) return
  unauthorizedHookInstalled = true
  setUnauthorizedHandler(() => {
    // Centralized 401 handling for authenticated requests.
    if (state.token || state.user) {
      clearAuthState({ sessionExpired: true })
    }
  })
}

export function useAuthStore() {
  installUnauthorizedHook()

  const isAuthenticated = computed(() => Boolean(state.token && state.user))
  const displayName = computed(() => state.user?.display_name || state.user?.username || '')

  return {
    state,
    isAuthenticated,
    displayName,
    bootstrap,
    login,
    logout,
    clearAuthState,
    getCurrentUser: async () => {
      if (!state.token) return null
      const user = await getCurrentUser()
      state.user = user
      return user
    }
  }
}

export function resetAuthStoreForTests(): void {
  clearAuthState()
  state.initialized = false
  state.loading = false
}
