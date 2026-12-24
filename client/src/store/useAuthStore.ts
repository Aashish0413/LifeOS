import { create } from 'zustand'
import { authApi } from '../services/endpoints'
import { clearTokens, getRefreshToken, getAccessToken, setTokens } from '../services/api'
import type { AuthUser } from '../types'

interface AuthState {
  user: AuthUser | null
  initialized: boolean
  loading: boolean
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>
  register: (email: string, password: string, fullName: string) => Promise<void>
  hydrate: () => Promise<void>
  refreshUser: () => Promise<void>
  setUser: (user: AuthUser) => void
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  initialized: false,
  loading: false,
  login: async (email, password, rememberMe = false) => {
    set({ loading: true })
    try {
      const res = await authApi.login({ email, password, rememberMe })
      setTokens(res.accessToken, res.refreshToken)
      set({ user: res.user, initialized: true })
      const me = await authApi.me()
      set({ user: me.user })
    } finally {
      set({ loading: false })
    }
  },
  register: async (email, password, fullName) => {
    set({ loading: true })
    try {
      const res = await authApi.register({ email, password, fullName })
      setTokens(res.accessToken, res.refreshToken)
      set({ user: res.user, initialized: true })
    } finally {
      set({ loading: false })
    }
  },
  hydrate: async () => {
    if (!getAccessToken()) {
      set({ initialized: true, user: null })
      return
    }
    try {
      const me = await authApi.me()
      set({ user: me.user, initialized: true })
    } catch {
      clearTokens()
      set({ user: null, initialized: true })
    }
  },
  refreshUser: async () => {
    const me = await authApi.me()
    set({ user: me.user })
  },
  setUser: (user) => set({ user }),
  logout: async () => {
    const token = getRefreshToken()
    try {
      if (token) await authApi.logout(token)
    } catch {
      // ignore network errors during logout
    }
    clearTokens()
    set({ user: null, initialized: true })
  },
}))
