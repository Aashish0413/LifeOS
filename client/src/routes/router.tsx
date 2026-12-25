import type { ReactNode } from 'react'
import { createBrowserRouter, Navigate, isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { MainLayout } from '../components/layout/MainLayout'
import { AuthLayout } from '../components/layout/AuthLayout'
import { ProtectedRoute, PublicRoute } from './ProtectedRoute'
import { LoginPage } from '../pages/auth/LoginPage'
import { RegisterPage } from '../pages/auth/RegisterPage'
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage'
import { DashboardPage } from '../pages/dashboard/DashboardPage'
import { SchedulePage } from '../pages/schedule/SchedulePage'
import { TasksPage } from '../pages/tasks/TasksPage'
import { RoutinesPage } from '../pages/routines/RoutinesPage'
import { FinancePage } from '../pages/finance/FinancePage'
import { GoalsPage } from '../pages/goals/GoalsPage'
import { NotesPage } from '../pages/notes/NotesPage'
import { AnalyticsPage } from '../pages/analytics/AnalyticsPage'
import { SettingsPage } from '../pages/settings/SettingsPage'

const protect = (node: ReactNode) => <ProtectedRoute>{node}</ProtectedRoute>
const publicOnly = (node: ReactNode) => <PublicRoute>{node}</PublicRoute>

function RouteError() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error ? error.message : 'Something went wrong.'
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F6F9F7] px-6 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#E1F3E9] text-xl font-extrabold text-[#075B43]">!</div>
      <h1 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">Something went wrong</h1>
      <p className="max-w-md text-sm text-[var(--muted)]">{message}</p>
      <button onClick={() => window.location.href = '/dashboard'} className="rounded-xl bg-[#075B43] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064A36]">Back to Dashboard</button>
    </div>
  )
}

export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    element: <MainLayout />,
    children: [
      { path: '/', element: <Navigate to="/dashboard" replace /> },
      { path: '/dashboard', element: protect(<DashboardPage />) },
      { path: '/schedule', element: protect(<SchedulePage />) },
      { path: '/tasks', element: protect(<TasksPage />) },
      { path: '/routines', element: protect(<RoutinesPage />) },
      { path: '/finance', element: protect(<FinancePage />) },
      { path: '/goals', element: protect(<GoalsPage />) },
      { path: '/notes', element: protect(<NotesPage />) },
      { path: '/analytics', element: protect(<AnalyticsPage />) },
      { path: '/settings', element: protect(<SettingsPage />) },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: '/login', element: publicOnly(<LoginPage />) },
      { path: '/register', element: publicOnly(<RegisterPage />) },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/dashboard" replace /> },
])
