import { create } from 'zustand'
import { authApi } from '../services/endpoints'
import { AUTH_EXPIRED_EVENT, clearApiCache } from '../services/api'
import { useUiStore } from './useUiStore'
import type { AuthUser } from '../types'

interface AuthState {
  user: AuthUser | null
  initialized: boolean
  loading: boolean
  sessionExpired: boolean
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>
  register: (email: string, password: string, confirmPassword: string, fullName: string) => Promise<string>
  hydrate: () => Promise<void>
  refreshUser: () => Promise<void>
  setUser: (user: AuthUser) => void
  logout: () => Promise<void>
}

function applyUserAppearance(user: AuthUser | null) {
  const setting = user?.setting
  if (!setting) return
  useUiStore.getState().setAppearance({
    theme: setting.theme,
    accentColor: setting.accentColor,
    sidebarCollapsed: setting.sidebarCollapsed,
    fontPreference: setting.fontPreference,
  })
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  initialized: false,
  loading: false,
  sessionExpired: false,
  login: async (email, password, rememberMe = false) => {
    set({ loading: true })
    try {
      const res = await authApi.login({ email, password, rememberMe })
      applyUserAppearance(res.user)
      set({ user: res.user, initialized: true, sessionExpired: false })
    } finally {
      set({ loading: false })
    }
  },
  register: async (email, password, confirmPassword, fullName) => {
    set({ loading: true })
    try {
      const res = await authApi.register({ email, password, confirmPassword, fullName })
      return res.message
    } finally {
      set({ loading: false })
    }
  },
  hydrate: async () => {
    try {
      const me = await authApi.me()
      applyUserAppearance(me.user)
      set({ user: me.user, initialized: true })
    } catch {
      clearApiCache()
      set({ user: null, initialized: true })
    }
  },
  refreshUser: async () => {
    const me = await authApi.me()
    applyUserAppearance(me.user)
    set({ user: me.user })
  },
  setUser: (user) => set({ user }),
  logout: async () => {
    try {
      await authApi.logout()
    } catch {
      // ignore network errors during logout
    }
    clearApiCache()
    set({ user: null, initialized: true, sessionExpired: false })
  },
}))

window.addEventListener(AUTH_EXPIRED_EVENT, () => {
  clearApiCache()
  useAuthStore.setState({ user: null, initialized: true, sessionExpired: true })
})
