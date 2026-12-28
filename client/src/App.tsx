import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'sonner'
import { router } from './routes/router'
import { useAuthStore } from './store/useAuthStore'
import { useUiStore } from './store/useUiStore'

export default function App() {
  const hydrate = useAuthStore((s) => s.hydrate)
  const applyTheme = useUiStore((s) => s.applyTheme)
  const theme = useUiStore((s) => s.theme)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    applyTheme()
    if (theme !== 'SYSTEM') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [applyTheme, theme])

  return (
    <>
      <RouterProvider router={router} />
      <Toaster position="top-right" richColors closeButton />
    </>
  )
}
