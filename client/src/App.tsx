import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'sonner'
import { router } from './routes/router'
import { useAuthStore } from './store/useAuthStore'
import { useUiStore } from './store/useUiStore'

export default function App() {
  const hydrate = useAuthStore((s) => s.hydrate)
  const applyTheme = useUiStore((s) => s.applyTheme)

  useEffect(() => {
    hydrate()
    applyTheme()
  }, [hydrate, applyTheme])

  return (
    <>
      <RouterProvider router={router} />
      <Toaster position="top-right" richColors closeButton />
    </>
  )
}
