import { create } from 'zustand'
import type { ThemeMode } from '../types'

interface UiState {
  sidebarCollapsed: boolean
  mobileOpen: boolean
  theme: ThemeMode
  accentColor: string
  fontPreference: string
  toggleCollapsed: () => void
  setMobileOpen: (open: boolean) => void
  setAppearance: (patch: Partial<Pick<UiState, 'theme' | 'accentColor' | 'fontPreference' | 'sidebarCollapsed'>>) => void
  applyTheme: () => void
}

export const useUiStore = create<UiState>((set, get) => ({
  sidebarCollapsed: false,
  mobileOpen: false,
  theme: 'LIGHT',
  accentColor: '#075B43',
  fontPreference: 'Inter',
  toggleCollapsed: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileOpen: (open) => set({ mobileOpen: open }),
  setAppearance: (patch) => {
    set(patch)
    get().applyTheme()
  },
  applyTheme: () => {
    const { theme, accentColor, fontPreference } = get()
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const dark = theme === 'DARK' || (theme === 'SYSTEM' && prefersDark)
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
    document.documentElement.style.setProperty('--accent', accentColor)
    document.documentElement.style.setProperty('--font-family', fontPreference === 'Manrope' ? '"Manrope", sans-serif' : '"Inter", sans-serif')
  },
}))
