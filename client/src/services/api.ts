import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'

export const ACCESS_KEY = 'lifeos_access_token'
export const REFRESH_KEY = 'lifeos_refresh_token'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
})

let refreshPromise: Promise<string | null> | null = null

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
      .catch(() => {
        clearTokens()
        return null
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ error?: { message?: string; code?: string } }>) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean }
    const status = error.response?.status
    if (status === 401 && !original._retry && !original.url?.includes('/auth/')) {
      original._retry = true
      const token = await refreshAccessToken()
      if (token) {
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      }
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login'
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
