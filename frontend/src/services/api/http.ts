import axios, {
  AxiosHeaders,
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestHeaders,
  type InternalAxiosRequestConfig
} from 'axios'

export interface UnauthorizedApiError extends Error {
  status: 401
  isUnauthorized: true
  isSessionExpired?: boolean
  originalError?: unknown
}

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim() || '/api'

export const http: AxiosInstance = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  }
})

let accessToken: string | null = null
let unauthorizedHandler: ((error: AxiosError) => void) | null = null

export function setApiAccessToken(token: string | null): void {
  accessToken = token
}

export function getApiAccessToken(): string | null {
  return accessToken
}

export function setUnauthorizedHandler(handler: ((error: AxiosError) => void) | null): void {
  unauthorizedHandler = handler
}

function isAuthEndpoint(url?: string): boolean {
  if (!url) return false
  return url.includes('/auth/login') || url.endsWith('/auth/login')
}

function markUnauthorized(error: AxiosError, sessionExpired = false): UnauthorizedApiError {
  const enriched = (error as AxiosError & Partial<UnauthorizedApiError>)
  if (!enriched.message) enriched.message = sessionExpired ? 'Session expired' : 'Unauthorized'
  enriched.status = 401
  enriched.isUnauthorized = true
  enriched.isSessionExpired = sessionExpired
  enriched.originalError = error
  return enriched as UnauthorizedApiError
}

http.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (accessToken) {
      const headers = AxiosHeaders.from(config.headers ?? {})
      headers.set('Authorization', `Bearer ${accessToken}`)
      config.headers = headers as AxiosRequestHeaders
    }
    return config
  },
  (error: AxiosError) => Promise.reject(error)
)

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status
    if (status === 401) {
      const requestUrl = error.config?.url
      const hadAuthHeader = Boolean(error.config?.headers && 'Authorization' in (error.config.headers as Record<string, unknown>))
      const sessionExpired = Boolean(accessToken || hadAuthHeader)

      // Avoid triggering session-expired loops for login failures.
      if (!isAuthEndpoint(requestUrl)) {
        unauthorizedHandler?.(error)
      }

      return Promise.reject(markUnauthorized(error, sessionExpired))
    }
    return Promise.reject(error)
  }
)

export function getApiBaseUrl(): string {
  return baseURL
}
