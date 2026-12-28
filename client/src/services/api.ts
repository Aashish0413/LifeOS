import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

export const ACCESS_KEY = 'lifeos_access_token'
export const REFRESH_KEY = 'lifeos_refresh_token'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
})

const GET_CACHE_TTL_MS = 20_000
const getCache = new Map<string, { data: unknown; expiresAt: number }>()
const inFlightGets = new Map<string, Promise<AxiosResponse>>()

const NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
]

let refreshPromise: Promise<string | null> | null = null

export function clearApiCache(): void {
  getCache.clear()
}

function cacheKey(config: AxiosRequestConfig): string {
  const params = config.params ? JSON.stringify(config.params, Object.keys(config.params).sort()) : ''
  return `${config.baseURL ?? ''}|${config.url ?? ''}|${params}`
}

export function apiGet<T = unknown>(url: string, config?: AxiosRequestConfig & { cache?: boolean }): Promise<AxiosResponse<T>> {
  const cacheable = config?.cache !== false && !config?.signal
  const key = cacheKey({ ...config, url })

  if (cacheable) {
    const cached = getCache.get(key)
    if (cached && cached.expiresAt > Date.now()) {
      return Promise.resolve({ data: cached.data as T } as AxiosResponse<T>)
    }
    const pending = inFlightGets.get(key)
    if (pending) return pending as Promise<AxiosResponse<T>>
  }

  const promise = api.get<T>(url, config)
    .then((res) => {
      if (cacheable) getCache.set(key, { data: res.data, expiresAt: Date.now() + GET_CACHE_TTL_MS })
      return res
    })
    .finally(() => {
      inFlightGets.delete(key)
    })

  if (cacheable) inFlightGets.set(key, promise as Promise<AxiosResponse>)
  return promise
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY)
}
export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY)
}
export function setTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_KEY, accessToken)
  localStorage.setItem(REFRESH_KEY, refreshToken)
}
export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return null
  if (!refreshPromise) {
    refreshPromise = api
      .post('/auth/refresh', { refreshToken }, { headers: { Authorization: undefined } })
      .then((res) => {
        const data = res.data as { accessToken: string; refreshToken: string }
        setTokens(data.accessToken, data.refreshToken)
        return data.accessToken
      })
      .catch((err: unknown) => {
        const status = (err as AxiosError)?.response?.status
        if (status === 401 || status === 403) clearTokens()
        return null
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

api.interceptors.response.use(
  (response) => {
    const method = response.config.method?.toLowerCase()
    if (method && method !== 'get' && method !== 'head' && method !== 'options') {
      clearApiCache()
    }
    return response
  },
  async (error: AxiosError<{ error?: { message?: string; code?: string } }>) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean }
    const status = error.response?.status
    const url = original.url ?? ''
    const skipRefresh = NO_REFRESH_PATHS.some((p) => url.includes(p))

    if (status === 401 && !original._retry && !skipRefresh) {
      original._retry = true
      const token = await refreshAccessToken()
      if (token) {
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      }
      if (!getRefreshToken() && !window.location.pathname.startsWith('/login')) {
        window.location.assign('/login')
      }
    }
    const message =
      error.response?.data?.error?.message ||
      (error.message === 'Network Error' ? 'Unable to reach the server. Please try again.' : error.message) ||
      'Something went wrong'
    return Promise.reject(new Error(message))
  },
)

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  return 'Something went wrong'
}

export async function downloadFile(url: string, filename: string, options?: { method?: 'get' | 'post'; data?: unknown }) {
  const res = await api({
    url,
    method: options?.method ?? 'get',
    data: options?.data,
    responseType: 'blob',
  })
  const blob = res.data as Blob
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(objectUrl)
}
