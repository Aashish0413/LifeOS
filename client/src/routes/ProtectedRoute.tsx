import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuthStore } from '../store/useAuthStore'
import { LoadingState } from '../components/ui'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const initialized = useAuthStore((s) => s.initialized)
  const sessionExpired = useAuthStore((s) => s.sessionExpired)
  const location = useLocation()
  if (!initialized) return <div className="grid min-h-screen place-items-center"><LoadingState label="Loading LifeOS..." /></div>
  if (!user) return <Navigate to="/login" state={{ from: { pathname: location.pathname, search: location.search }, expired: sessionExpired }} replace />
  return <>{children}</>
}

export function PublicRoute({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const initialized = useAuthStore((s) => s.initialized)
  if (!initialized) return <div className="grid min-h-screen place-items-center"><LoadingState label="Loading LifeOS..." /></div>
  if (user) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}
