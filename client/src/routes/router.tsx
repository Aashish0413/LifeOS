import type { ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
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

export const router = createBrowserRouter([
  {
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
