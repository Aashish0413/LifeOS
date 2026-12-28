import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { MainLayout } from '../components/layout/MainLayout'
import { AuthLayout } from '../components/layout/AuthLayout'
import { ProtectedRoute, PublicRoute } from './ProtectedRoute'

const LoginPage = lazy(() => import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })))
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })))
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const SchedulePage = lazy(() => import('../pages/schedule/SchedulePage').then((m) => ({ default: m.SchedulePage })))
const TasksPage = lazy(() => import('../pages/tasks/TasksPage').then((m) => ({ default: m.TasksPage })))
const RoutinesPage = lazy(() => import('../pages/routines/RoutinesPage').then((m) => ({ default: m.RoutinesPage })))
const FinancePage = lazy(() => import('../pages/finance/FinancePage').then((m) => ({ default: m.FinancePage })))
const GoalsPage = lazy(() => import('../pages/goals/GoalsPage').then((m) => ({ default: m.GoalsPage })))
const NotesPage = lazy(() => import('../pages/notes/NotesPage').then((m) => ({ default: m.NotesPage })))
const AnalyticsPage = lazy(() => import('../pages/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })))
const SettingsPage = lazy(() => import('../pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--border)] border-t-[#075B43]" />
    </div>
  )
}

const protect = (node: ReactNode) => (
  <ProtectedRoute>
    <Suspense fallback={<PageFallback />}>{node}</Suspense>
  </ProtectedRoute>
)
const publicOnly = (node: ReactNode) => (
  <PublicRoute>
    <Suspense fallback={<PageFallback />}>{node}</Suspense>
  </PublicRoute>
)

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
      { path: '/forgot-password', element: <Suspense fallback={<PageFallback />}><ForgotPasswordPage /></Suspense> },
      { path: '/reset-password', element: <Suspense fallback={<PageFallback />}><ResetPasswordPage /></Suspense> },
    ],
  },
  { path: '*', element: <Navigate to="/dashboard" replace /> },
])
