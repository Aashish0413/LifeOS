import { createBrowserRouter, Navigate } from 'react-router-dom'
import { MainLayout } from './layouts/MainLayout'
import { AuthLayout } from './layouts/AuthLayout'
import { DashboardPage } from '../features/dashboard/pages/DashboardPage'
import { SchedulePage } from '../features/schedule/pages/SchedulePage'
import { TasksPage } from '../features/tasks/pages/TasksPage'
import { RoutinesPage } from '../features/routines/pages/RoutinesPage'
import { FinancePage } from '../features/finance/pages/FinancePage'
import { TransactionsPage } from '../features/finance/pages/TransactionsPage'
import { BudgetsPage } from '../features/finance/pages/BudgetsPage'
import { PlannedExpensesPage } from '../features/finance/pages/PlannedExpensesPage'
import { GoalsPage } from '../features/goals/pages/GoalsPage'
import { NotesPage } from '../features/notes/pages/NotesPage'
import { AnalyticsPage } from '../features/analytics/pages/AnalyticsPage'
import { SettingsPage } from '../features/settings/pages/SettingsPage'

export const router = createBrowserRouter([
  {
    element: <MainLayout />,
    children: [
      { path: '/', element: <Navigate to="/dashboard" replace /> },
      { path: '/dashboard', element: <DashboardPage /> },
      { path: '/schedule', element: <SchedulePage /> },
      { path: '/tasks', element: <TasksPage /> },
      { path: '/routines', element: <RoutinesPage /> },
      { path: '/finance', element: <FinancePage /> },
      { path: '/finance/transactions', element: <TransactionsPage /> },
      { path: '/finance/budgets', element: <BudgetsPage /> },
      { path: '/finance/planned-expenses', element: <PlannedExpensesPage /> },
      { path: '/goals', element: <GoalsPage /> },
      { path: '/notes', element: <NotesPage /> },
      { path: '/analytics', element: <AnalyticsPage /> },
      { path: '/settings', element: <SettingsPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: '/login', element: <PlaceholderAuth title="Welcome back" /> },
      { path: '/register', element: <PlaceholderAuth title="Create your account" /> },
      { path: '/forgot-password', element: <PlaceholderAuth title="Reset password" /> },
    ],
  },
])

function PlaceholderAuth({ title }: { title: string }) {
  return <div className="panel mx-auto max-w-md p-8 text-center"><h1 className="text-2xl font-semibold">{title}</h1><p className="mt-2 text-muted">Authentication UI will be added here.</p></div>
}
